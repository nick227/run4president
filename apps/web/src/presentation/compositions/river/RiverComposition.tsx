import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildRiverCollectionConfig } from '@/presentation/entity-configs/river/river.collection'
import { mapRiverItem, useRiverQuery } from '@/application/queries/river.queries'
import { useLocalPosts } from '@/application/state/localPosts'
import { LocalPostList } from '@/presentation/capabilities/posts/LocalPostCard'

export function RiverComposition() {
  const river = useRiverQuery()
  const localPosts = useLocalPosts({ destination: 'river' })
  const config = buildRiverCollectionConfig()
  const items = (river.data?.pages.flatMap((page) => page.data) ?? []).map(mapRiverItem)

  return (
    <div className="space-y-6">
      {localPosts.length > 0 ? (
        <section className="space-y-2">
          <h2 className="h2">Your posts</h2>
          <LocalPostList posts={localPosts} />
        </section>
      ) : null}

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
