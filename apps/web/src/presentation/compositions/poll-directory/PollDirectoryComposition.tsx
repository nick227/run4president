import { useSearchParams } from 'react-router-dom'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildPollCollectionConfig } from '@/presentation/entity-configs/poll/poll.collection'
import { mapPollSummary, usePollDirectoryQuery } from '@/application/queries/poll.queries'
import type { Poll } from '@/domain/entities/poll/poll.model'
import { FilterChips, type FilterChipOption } from '@/presentation/ui/navigation/FilterChips'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'
import { useCanonicalRoute } from '@/app/routing/useCanonicalRoute'

const filters: readonly FilterChipOption<Poll['status']>[] = [
  { label: 'All' },
  { label: 'Open', value: 'ACTIVE' },
  { label: 'Upcoming', value: 'SCHEDULED' },
  { label: 'Closed', value: 'CLOSED' },
]

function readStatus(value: string | null) {
  return filters.find((filter) => filter.value === value)?.value
}

export function PollDirectoryComposition() {
  useCanonicalRoute('vote.polls')
  const [params, setParams] = useSearchParams()
  const status = readStatus(params.get('status'))
  const directory = usePollDirectoryQuery({ status })
  const config = buildPollCollectionConfig()
  const items = (directory.data?.pages.flatMap((page) => page.data) ?? []).map(mapPollSummary)
  const selectedFilter = filters.find((filter) => filter.value === status)
  usePageBreadcrumbs(selectedFilter
    ? [{ label: 'Vote', to: routePath('vote.index') }, { label: 'Polls', to: routePath('vote.polls') }, { label: selectedFilter.label }]
    : [{ label: 'Vote', to: routePath('vote.index') }, { label: 'Polls' }])

  return (
    <div className="space-y-4">
      <FilterChips
        label="Filter polls by availability"
        options={filters}
        value={status}
        onChange={(nextStatus) => setParams(nextStatus ? { status: nextStatus } : {})}
      />
      <CollectionSurface
        config={config}
        items={items}
        isLoading={directory.isLoading}
        isFetchingMore={directory.isFetchingNextPage}
        hasMore={directory.hasNextPage}
        onLoadMore={() => directory.fetchNextPage()}
        errorMessage={directory.error ? 'Could not load polls.' : null}
      />
    </div>
  )
}
