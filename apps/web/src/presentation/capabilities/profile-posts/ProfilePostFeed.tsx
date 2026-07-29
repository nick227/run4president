import { useRiverQuery, mapRiverItem } from '@/application/queries/river.queries'
import { buildRiverCollectionConfig } from '@/presentation/entity-configs/river/river.collection'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { ComposeLink } from '@/presentation/capabilities/posts/LocalPostCard'

export function ProfilePostFeed({
  campaignId,
  isOwner,
}: {
  campaignId: string
  isOwner?: boolean
}) {
  const query = useRiverQuery({ creatorCampaignId: campaignId, sourceEntityType: 'Post' })
  const items = (query.data?.pages.flatMap((page) => page.data) ?? []).map(mapRiverItem)
  const base = buildRiverCollectionConfig()

  return (
    <CollectionSurface
      config={{
        ...base,
        title: 'Posts',
        description: undefined,
        headerAction: isOwner ? <ComposeLink to="profile" /> : undefined,
        emptyTitle: 'No posts yet',
        emptyDescription: isOwner ? 'Share an update from New post.' : undefined,
      }}
      items={items}
      isLoading={query.isLoading}
      isFetchingMore={query.isFetchingNextPage}
      hasMore={query.hasNextPage}
      onLoadMore={() => query.fetchNextPage()}
      errorMessage={query.error ? 'Could not load posts.' : null}
    />
  )
}
