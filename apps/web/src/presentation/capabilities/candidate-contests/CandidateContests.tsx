import { Link } from 'react-router-dom'
import { useCampaignContestParticipationsQuery } from '@/application/queries/contest.queries'
import { Badge } from '@/presentation/ui/layout/Badge'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import { contestPath } from '@/app/routing/voteRoutes'
import { routePath } from '@/app/routing/routeManifest'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'

export function CandidateContests({ campaignId }: { campaignId: string }) {
  const participations = useCampaignContestParticipationsQuery(campaignId)
  const me = useCurrentUserQuery()
  const rows = (participations.data?.data ?? []).slice(0, 3)
  const isOwner = me.data?.data?.campaignId === campaignId
  if (participations.isLoading) return <p className="text-sm text-muted-foreground">Loading elections…</p>
  if (!rows.length) return <div className="space-y-2"><p className="text-sm text-muted-foreground">No additional election appearances yet.</p>{isOwner ? <Link to={routePath('inbox.invitations')} className="text-sm text-primary hover:underline">Review election invitations</Link> : null}</div>
  return (
    <div className="space-y-3">
      {rows.map(({ contest, option }) => {
        const action = option.consentStatus === 'PENDING' ? 'Respond' : contest.status === 'OPEN' && contest.viewer?.canVote ? 'Vote' : 'View'
        return (
          <div key={option.id} className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><Link to={contestPath(contest.kind, contest.id)} className="font-medium hover:underline">{contest.office?.title ?? contest.title}</Link><div className="mt-1 flex flex-wrap gap-2"><Badge tone={contest.status === 'OPEN' ? 'success' : 'muted'}>{humanizeEnumLabel(contest.status)}</Badge><span className="text-xs text-muted-foreground">{humanizeEnumLabel(option.admissionStatus)}</span></div></div>
            <ActionLink to={contestPath(contest.kind, contest.id)} variant={action === 'Vote' || action === 'Respond' ? 'default' : 'outline'} size="sm">{action}</ActionLink>
          </div>
        )
      })}
      <div className="flex flex-wrap gap-4"><Link to={routePath('vote.elections')} className="text-sm text-primary hover:underline">View all elections</Link>{isOwner ? <Link to={routePath('inbox.invitations')} className="text-sm text-primary hover:underline">Election invitations</Link> : null}</div>
    </div>
  )
}
