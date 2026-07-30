import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { useCampaignPosts } from '@project/sdk'
import { mapPost } from '@/application/queries/post.queries'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { Badge } from '@/presentation/ui/layout/Badge'
import { PostMediaViewer } from '@/presentation/capabilities/posts/PostMediaViewer'
import { PostComposerComposition } from '@/presentation/compositions/post-composer/PostComposerComposition'
import { Button } from '@/presentation/ui/forms/Button'

export function ProfilePostFeed({
  campaignId,
  isOwner,
}: {
  campaignId: string
  isOwner?: boolean
}) {
  const [isComposing, setIsComposing] = useState(false)
  const query = useCampaignPosts(campaignId)
  const items = (query.data?.pages.flatMap((page) => page.data) ?? []).map(mapPost)

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="h2">Posts</h2>
        {isOwner ? (
          <Button
            type="button"
            variant={isComposing ? 'ghost' : 'default'}
            size="sm"
            onClick={() => setIsComposing((current) => !current)}
          >
            {isComposing ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {isComposing ? 'Close composer' : 'New post'}
          </Button>
        ) : null}
      </header>

      {isOwner && isComposing ? (
        <PostComposerComposition
          mode="inline"
          onCancel={() => setIsComposing(false)}
          onPublished={async () => {
            await query.refetch()
            setIsComposing(false)
          }}
        />
      ) : null}

      <CollectionSurface
        config={{
          variant: 'feed',
          emptyTitle: 'No posts yet',
          emptyDescription: isOwner ? 'Publish your first campaign update.' : undefined,
          getItemKey: (post) => post.id,
          renderItem: ({ item: post }) => (
            <article className="space-y-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {post.category ? <Badge tone="muted">{post.category.name}</Badge> : null}
                <span className="micro">{new Date(post.createdAt).toLocaleString()}</span>
              </div>
              <Link to={`/posts/${post.id}`} className="block space-y-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {post.title ? <h3 className="font-semibold leading-snug">{post.title}</h3> : null}
                <p className="line-clamp-4 whitespace-pre-wrap text-sm text-muted-foreground">
                  {post.body}
                </p>
              </Link>
              {post.media.length ? <PostMediaViewer media={post.media.slice(0, 1)} /> : null}
            </article>
          ),
        }}
        items={items}
        isLoading={query.isLoading}
        isFetchingMore={query.isFetchingNextPage}
        hasMore={query.hasNextPage}
        onLoadMore={() => query.fetchNextPage()}
        errorMessage={query.error ? 'Could not load posts.' : null}
      />
    </div>
  )
}
