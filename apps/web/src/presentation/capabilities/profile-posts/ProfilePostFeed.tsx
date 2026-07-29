import { useLocalPosts } from '@/application/state/localPosts'
import { ComposeLink, LocalPostList } from '@/presentation/capabilities/posts/LocalPostCard'

export function ProfilePostFeed({
  campaignId,
  isOwner,
}: {
  campaignId: string
  isOwner?: boolean
}) {
  const posts = useLocalPosts({ campaignId, destination: 'profile' })

  return (
    <div className="space-y-4">
      <div className="page-header">
        <h2 className="h2">Posts</h2>
        {isOwner ? (
          <div className="page-header-actions">
            <ComposeLink to="profile" />
          </div>
        ) : null}
      </div>

      <LocalPostList
        posts={posts}
        empty={
          <p className="py-8 text-sm text-muted-foreground">
            {isOwner ? 'No posts yet — share an update from New post.' : 'No posts yet.'}
          </p>
        }
      />
    </div>
  )
}
