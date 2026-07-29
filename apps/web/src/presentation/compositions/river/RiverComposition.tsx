import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildRiverCollectionConfig } from '@/presentation/entity-configs/river/river.collection'
import { mapRiverItem, useRiverQuery } from '@/application/queries/river.queries'

export function RiverComposition() {
  const river = useRiverQuery()
  const config = buildRiverCollectionConfig()
  const items = (river.data?.pages.flatMap((page) => page.data) ?? []).map(mapRiverItem)

  return (
    <div className="space-y-6">
      <CollectionSurface
        config={config}
        items={items}
        isLoading={river.isLoading}
        isFetchingMore={river.isFetchingNextPage}
        hasMore={river.hasNextPage}
        onLoadMore={() => river.fetchNextPage()}
        errorMessage={river.error ? 'Could not load the River.' : null}
      />
    </div>
  )
}
