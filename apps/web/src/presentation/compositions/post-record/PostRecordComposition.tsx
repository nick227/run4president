import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPostRecordConfig } from '@/presentation/entity-configs/post/post.record'
import { mapPost, usePostQuery } from '@/application/queries/post.queries'

export function PostRecordComposition() {
  const { postId } = useParams<{ postId: string }>()
  const query = usePostQuery(postId!)
  const post = query.data?.data ? mapPost(query.data.data) : null

  if (!post && !query.isLoading) {
    return <p className="text-muted-foreground">Post not found.</p>
  }

  return (
    <RecordSurface
      config={post ? buildPostRecordConfig(post) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load post.' : null}
    />
  )
}
