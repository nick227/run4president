import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPostRecordConfig } from '@/presentation/entity-configs/post/post.record'
import { mapPost, usePostQuery } from '@/application/queries/post.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useDeletePostCommand } from '@/application/commands/post.commands'
import { Button } from '@/presentation/ui/forms/Button'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { PostEngagement } from '@/presentation/capabilities/posts/PostEngagement'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

export function PostRecordComposition() {
  const { postId } = useParams<{ postId: string }>()
  const query = usePostQuery(postId!)
  const me = useCurrentUserQuery()
  const removePost = useDeletePostCommand(postId!)
  const navigate = useNavigate()
  const post = query.data?.data ? mapPost(query.data.data) : null
  usePageBreadcrumbs([
    { label: 'Stories', to: '/stories' },
    ...(post?.category ? [{ label: post.category.name, to: `/stories?category=${post.category.id}` }] : []),
    { label: post?.title ?? 'Story' },
  ])
  const canManage = Boolean(
    post &&
    (post.campaignId === me.data?.data?.campaignId ||
      (post.authorType === 'SYSTEM' && me.data?.data?.role === 'ADMIN')),
  )

  if (!post && !query.isLoading) {
    return <p className="text-muted-foreground">Post not found.</p>
  }

  return (
    <RecordSurface
      config={post ? buildPostRecordConfig(post, {
        actions: canManage ? (
          <div className="flex gap-2">
            <ActionLink to={`/compose?edit=${post.id}`} variant="outline">Edit</ActionLink>
            <Button
              type="button"
              variant="outline"
              loading={removePost.isPending}
              onClick={async () => {
                if (!window.confirm('Delete this post?')) return
                await removePost.mutateAsync()
                toast.success('Post deleted')
                navigate('/')
              }}
            >
              Delete
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(window.location.href)
              toast.success('Link copied')
            }}
          >
            Share
          </Button>
        ),
        social: <PostEngagement postId={post.id} />,
      }) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load post.' : null}
    />
  )
}
