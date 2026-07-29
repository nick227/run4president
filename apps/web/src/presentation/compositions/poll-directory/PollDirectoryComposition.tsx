import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildPollCollectionConfig } from '@/presentation/entity-configs/poll/poll.collection'
import { mapPollSummary, usePollDirectoryQuery } from '@/application/queries/poll.queries'

export function PollDirectoryComposition() {
  const directory = usePollDirectoryQuery()
  const config = buildPollCollectionConfig()
  const items = (directory.data?.pages.flatMap((page) => page.data) ?? []).map(mapPollSummary)

  return (
    <CollectionSurface
      config={config}
      items={items}
      isLoading={directory.isLoading}
      isFetchingMore={directory.isFetchingNextPage}
      hasMore={directory.hasNextPage}
      onLoadMore={() => directory.fetchNextPage()}
      errorMessage={directory.error ? 'Could not load polls.' : null}
    />
  )
}
