import { Link, useSearchParams } from 'react-router-dom'
import { Award, BarChart3, Landmark, Music2, Plus, Trophy } from 'lucide-react'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildElectionCollectionConfig } from '@/presentation/entity-configs/election/election.collection'
import { useElectionsQuery } from '@/application/queries/election.queries'
import { CurrentPresidentHero } from '@/presentation/capabilities/current-president/CurrentPresidentHero'
import { useContestsQuery } from '@/application/queries/contest.queries'
import { useTopicsQuery } from '@/application/queries/post.queries'
import { buildContestCollectionConfig } from '@/presentation/entity-configs/contest/contest.collection'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { cn } from '@/presentation/ui/cn'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { mapPollSummary, usePollDirectoryQuery } from '@/application/queries/poll.queries'
import { buildPollCollectionConfig } from '@/presentation/entity-configs/poll/poll.collection'
import { PUBLIC_VOTE_TYPES, type InternalContestKind } from '@/domain/entities/contest/contest.presentation'
import { routePath } from '@/app/routing/routeManifest'
import { useCanonicalRoute } from '@/app/routing/useCanonicalRoute'

const PRESIDENTIAL = 'PRESIDENTIAL_RANKING' as const
const KINDS = [
  { id: 'OFFICE_ELECTION', icon: Landmark },
  { id: 'PREFERENCE', icon: Music2 },
  { id: 'AWARD', icon: Award },
  { id: 'RANKING', icon: BarChart3 },
] as const
type ContestKind = InternalContestKind

type DirectoryMode = 'overview' | 'elections' | 'community' | 'results'

export function ElectionsListComposition({ mode = 'overview' }: { mode?: DirectoryMode }) {
  const [params] = useSearchParams()
  const requestedKind = params.get('kind') as ContestKind | null
  const requested = KINDS.some((item) => item.id === requestedKind) ? requestedKind! : undefined
  const kind = mode === 'elections' ? 'OFFICE_ELECTION' : mode === 'community' && requested === 'OFFICE_ELECTION' ? undefined : requested
  const running = useElectionsQuery({ kind: PRESIDENTIAL, status: 'OPEN' })
  const previous = useElectionsQuery({ kind: PRESIDENTIAL, status: 'CERTIFIED' })
  const contests = useContestsQuery({ kind })
  const categoryCoverage = useContestsQuery()
  const activePolls = usePollDirectoryQuery({ status: 'ACTIVE' })
  const topics = useTopicsQuery()
  const group = topics.data?.data?.find((topic) => topic.slug === 'contest-categories')
  const categories = (topics.data?.data?.filter((topic) => topic.parentId === group?.id) ?? [])
    .sort((a, b) => a.name.localeCompare(b.name))
  const coveredCategoryIds = new Set(
    (categoryCoverage.data?.pages.flatMap((page) => page.data) ?? []).map((contest) => contest.categoryTopicId),
  )
  const visibleCategories = categories.filter((category) => coveredCategoryIds.has(category.id))
  const runningItems = running.data?.pages.flatMap((page) => page.data) ?? []
  const previousItems = previous.data?.pages.flatMap((page) => page.data) ?? []
  const allContestItems = contests.data?.pages.flatMap((page) => page.data) ?? []
  const contestItems = mode === 'community' && !kind ? allContestItems.filter((item) => item.kind !== 'OFFICE_ELECTION') : allContestItems
  const finalizedItems = allContestItems.filter((item) => ['FINALIZED', 'CERTIFIED', 'ARCHIVED'].includes(item.status))
  const activePollItems = (activePolls.data?.pages.flatMap((page) => page.data) ?? []).map(mapPollSummary).slice(0, 3)
  const activePollConfig = { ...buildPollCollectionConfig(), title: undefined, description: undefined, headerAction: undefined }
  const selectedKind = kind && mode !== 'elections' ? PUBLIC_VOTE_TYPES[kind] : undefined
  useCanonicalRoute(mode === 'overview' ? 'vote.index' : mode === 'elections' ? 'vote.elections' : mode === 'community' ? 'vote.community' : 'vote.results')
  usePageBreadcrumbs(selectedKind
    ? [{ label: 'Vote', to: routePath('vote.index') }, { label: mode === 'community' ? 'Community votes' : 'Elections', to: routePath(mode === 'community' ? 'vote.community' : 'vote.elections') }, { label: selectedKind.label }]
    : mode === 'overview' ? [{ label: 'Vote' }] : [{ label: 'Vote', to: '/vote' }, { label: mode === 'elections' ? 'Elections' : mode === 'community' ? 'Community votes' : 'Results' }])

  function typeHref(nextKind?: ContestKind) {
    const base = mode === 'community' ? routePath('vote.community') : mode === 'elections' ? routePath('vote.elections') : routePath('vote.index')
    return nextKind ? `${base}?kind=${nextKind}${mode === 'overview' ? '#elections' : ''}` : `${base}${mode === 'overview' ? '#elections' : ''}`
  }

  const heading = mode === 'elections' ? 'Elections' : mode === 'community' ? 'Community votes' : mode === 'results' ? 'Results' : 'Vote on leadership—and everything else'
  const description = mode === 'elections'
    ? 'Presidential and community-created elections for offices and titles.'
    : mode === 'community'
      ? 'Choices, rankings, and awards created by the community.'
      : mode === 'results'
        ? 'Finalized outcomes retain the meaning of their original vote type.'
        : 'The presidential race remains the platform’s primary election. Community elections extend the same ballot infrastructure to offices, culture, products, places, ideas, and awards.'

  return <div className="space-y-10">
    <header className="space-y-4">
      <div className="space-y-3">
        <p className="micro">Elections and preferences</p>
        <h1 className="h1">{heading}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
      </div>
      {mode !== 'results' ? <ActionLink to={routePath(mode === 'community' ? 'vote.community.create' : 'vote.election.create')} size="lg" className="w-fit"><Plus size={18} /> {mode === 'community' ? 'Add community vote' : 'Add election'}</ActionLink> : null}
    </header>

    {mode === 'overview' || mode === 'elections' ? <section id="president" className="scroll-mt-6 space-y-3"><div><h2 className="h2">Presidential race</h2><p className="text-sm text-muted-foreground">Continuous voting across presidential terms.</p></div><CurrentPresidentHero /></section> : null}

    {mode !== 'results' ? <section className="space-y-4">
      <div><h2 className="h2">Browse by category</h2><p className="text-sm text-muted-foreground">Open a category to browse its elections and completed results.</p></div>
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="sr-only"><tr><th>Category</th></tr></thead>
          <tbody>{visibleCategories.map((category) => (
            <tr key={category.id} className="border-t border-border first:border-t-0">
              <td><Link to={routePath('vote.election.category', { categorySlug: category.slug })} className="block px-4 py-3 font-medium transition-colors hover:bg-muted/50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">{category.name}</Link></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section> : null}

    {mode !== 'results' ? <section id="elections" className="scroll-mt-6 space-y-4">
      <div><h2 className="h2">{mode === 'elections' ? 'Community office elections' : 'Elections and community votes'}</h2><p className="text-sm text-muted-foreground">{mode === 'elections' ? 'Browse elections for community offices and titles.' : 'Filter the complete directory by vote type.'}</p></div>
      {mode !== 'elections' ? <div className="flex flex-wrap gap-2">
        <Link to={typeHref()} className={cn('rounded-full border px-3 py-2 text-sm', !kind && 'bg-foreground text-background')}>All types</Link>
        {KINDS.filter(({ id }) => mode !== 'community' || id !== 'OFFICE_ELECTION').map(({ id, icon: Icon }) => <Link key={id} to={typeHref(id)} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm', kind === id && 'bg-foreground text-background')}><Icon size={15} />{PUBLIC_VOTE_TYPES[id].pluralLabel}</Link>)}
      </div> : null}
      <CollectionSurface config={buildContestCollectionConfig()} items={contestItems} isLoading={contests.isLoading} isFetchingMore={contests.isFetchingNextPage} hasMore={contests.hasNextPage} onLoadMore={() => contests.fetchNextPage()} errorMessage={contests.error ? 'Could not load community votes.' : null} />
    </section> : null}

    {mode === 'overview' ? <section className="space-y-4"><div><h2 className="h2">Active polls</h2><p className="text-sm text-muted-foreground">Questions currently accepting responses.</p></div><CollectionSurface config={activePollConfig} items={activePollItems} isLoading={activePolls.isLoading} errorMessage={activePolls.error ? 'Could not load active polls.' : null} /><ActionLink to={routePath('vote.polls')} variant="outline">View all polls</ActionLink></section> : null}

    {mode === 'overview' ? <section className="space-y-2"><h2 className="h2">Current presidential term</h2><CollectionSurface config={buildElectionCollectionConfig({ emptyTitle: 'No presidential term is open right now', emptyDescription: 'Check back once the next term begins.' })} items={runningItems} isLoading={running.isLoading} isFetchingMore={running.isFetchingNextPage} hasMore={running.hasNextPage} onLoadMore={() => running.fetchNextPage()} errorMessage={running.error ? 'Could not load the current term.' : null} /></section> : null}
    {mode === 'results' ? <section className="space-y-2"><h2 className="h2">Community results</h2><CollectionSurface config={buildContestCollectionConfig()} items={finalizedItems} isLoading={contests.isLoading} errorMessage={contests.error ? 'Could not load community results.' : null} /></section> : null}
    {mode === 'overview' || mode === 'results' || mode === 'elections' ? <section id="results" className="scroll-mt-6 space-y-2"><div className="flex items-center gap-2"><Trophy size={18} /><h2 className="h2">Past presidential terms</h2></div><CollectionSurface config={buildElectionCollectionConfig({ emptyTitle: 'No certified terms yet', emptyDescription: 'Past presidential terms appear here once certified.' })} items={previousItems} isLoading={previous.isLoading} isFetchingMore={previous.isFetchingNextPage} hasMore={previous.hasNextPage} onLoadMore={() => previous.fetchNextPage()} errorMessage={previous.error ? 'Could not load past terms.' : null} /></section> : null}
  </div>
}
