import { matchPath, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useContestQuery } from '@/application/queries/contest.queries'
import { LEGACY_REDIRECTS } from '@/app/routing/legacyRedirects'
import { routePath } from '@/app/routing/routeManifest'
import { contestPath } from '@/app/routing/voteRoutes'
import { NotFoundComposition } from '@/presentation/compositions/not-found/NotFoundComposition'

export function StaticCompatibilityRedirectComposition() {
  const { pathname } = useLocation()
  const redirect = LEGACY_REDIRECTS.find((item) => item.resolution === undefined && matchPath({ path: item.from, end: true }, pathname))
  if (!redirect || typeof redirect.to !== 'string') return <NotFoundComposition />
  const match = matchPath({ path: redirect.from, end: true }, pathname)
  return <Navigate to={routePath(redirect.to, match?.params as Record<string, string>)} replace />
}

export function LegacyContestRedirectComposition({ manage = false }: { manage?: boolean }) {
  const { contestId = '' } = useParams<{ contestId: string }>()
  const contest = useContestQuery(contestId)
  if (contest.isLoading) return <p className="text-sm text-muted-foreground">Resolving vote…</p>
  if (!contest.data?.data) return <NotFoundComposition />
  return <Navigate to={contestPath(contest.data.data.kind, contestId, manage ? 'manage' : 'record')} replace />
}

export function LegacyContestCreateRedirectComposition() {
  const [params] = useSearchParams()
  const isCommunity = ['PREFERENCE', 'RANKING', 'AWARD'].includes(params.get('kind') ?? '')
  const query = params.toString()
  return <Navigate to={`${routePath(isCommunity ? 'vote.community.create' : 'vote.election.create')}${query ? `?${query}` : ''}`} replace />
}
