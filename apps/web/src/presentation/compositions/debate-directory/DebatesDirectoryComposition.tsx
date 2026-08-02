import { useSearchParams } from 'react-router-dom'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildDebateCollectionConfig } from '@/presentation/entity-configs/debate/debate.collection'
import { mapDebate, useDebatesQuery } from '@/application/queries/debate.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { FilterChips, type FilterChipOption } from '@/presentation/ui/navigation/FilterChips'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

type DebateStatus = 'SCHEDULED' | 'LIVE' | 'INTERRUPTED' | 'COMPLETED' | 'ARCHIVED' | 'CANCELED'

const filters: readonly FilterChipOption<DebateStatus>[] = [
  { label: 'All' },
  { label: 'Live', value: 'LIVE' },
  { label: 'Upcoming', value: 'SCHEDULED' },
  { label: 'Completed', value: 'COMPLETED' },
]

function readStatus(value: string | null) {
  return filters.find((filter) => filter.value === value)?.value
}

export function DebatesDirectoryComposition() {
  const [params, setParams] = useSearchParams()
  const status = readStatus(params.get('status'))
  const selectedFilter = filters.find((filter) => filter.value === status)
  usePageBreadcrumbs(selectedFilter
    ? [{ label: 'Discover', to: '/discover' }, { label: 'Debates', to: '/discover/debates' }, { label: selectedFilter.label }]
    : [{ label: 'Discover', to: '/discover' }, { label: 'Debates' }])
  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId ?? undefined

  const mine = useDebatesQuery(myCampaignId ? { campaignId: myCampaignId, status } : undefined)
  const directory = useDebatesQuery({ status })

  const myItems = (mine.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapDebate)
    .filter((debate) => status || ['LIVE', 'INTERRUPTED', 'SCHEDULED'].includes(debate.status))

  const myIds = new Set(myItems.map((d) => d.id))
  const allItems = (directory.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapDebate)
    .filter((d) => !myIds.has(d.id))

  const headerAction = <ActionLink to="/debates/new">Start a debate</ActionLink>
  const mineConfig = {
    ...buildDebateCollectionConfig({
      title: 'Your debates',
      description: status
        ? 'Your debates matching this filter.'
        : 'Live and scheduled debates you are part of.',
      emptyTitle: status ? 'No matching debates' : 'No active debates',
      emptyDescription: status
        ? 'Try another filter to see more debates.'
        : 'Start a debate or wait for an invitation.',
    }),
    headerAction,
  }
  const allConfig = buildDebateCollectionConfig({
    title: myItems.length > 0 ? 'All debates' : 'Debates',
    description: 'Public debates across the platform.',
  })

  return (
    <div className="space-y-4">
      <FilterChips
        label="Filter debates by session status"
        options={filters}
        value={status}
        onChange={(nextStatus) => setParams(nextStatus ? { status: nextStatus } : {})}
      />

      <div className="space-y-10">
        {myCampaignId ? (
          <CollectionSurface
            config={mineConfig}
            items={myItems}
            isLoading={mine.isLoading}
            errorMessage={mine.error ? 'Could not load your debates.' : null}
          />
        ) : null}

        <CollectionSurface
          config={{
            ...allConfig,
            headerAction: myCampaignId ? undefined : headerAction,
          }}
          items={allItems}
          isLoading={directory.isLoading}
          isFetchingMore={directory.isFetchingNextPage}
          hasMore={directory.hasNextPage}
          onLoadMore={() => directory.fetchNextPage()}
          errorMessage={directory.error ? 'Could not load debates.' : null}
        />
      </div>
    </div>
  )
}
