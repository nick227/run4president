import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildDebateCollectionConfig } from '@/presentation/entity-configs/debate/debate.collection'
import { mapDebate, useDebatesQuery } from '@/application/queries/debate.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function DebatesDirectoryComposition() {
  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId ?? undefined

  const mine = useDebatesQuery(myCampaignId ? { campaignId: myCampaignId } : undefined)
  const directory = useDebatesQuery()

  const myItems = (mine.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapDebate)
    .filter((d) => ['LIVE', 'INTERRUPTED', 'SCHEDULED'].includes(d.status))

  const myIds = new Set(myItems.map((d) => d.id))
  const allItems = (directory.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapDebate)
    .filter((d) => !myIds.has(d.id))

  const headerAction = <ActionLink to="/debates/new">Start a debate</ActionLink>
  const mineConfig = {
    ...buildDebateCollectionConfig({
      title: 'Your debates',
      description: 'Live and scheduled debates you are part of.',
      emptyTitle: 'No active debates',
      emptyDescription: 'Start a debate or wait for an invitation.',
    }),
    headerAction,
  }
  const allConfig = buildDebateCollectionConfig({
    title: myItems.length > 0 ? 'All debates' : 'Debates',
    description: 'Public debates across the platform.',
  })

  return (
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
  )
}
