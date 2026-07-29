import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPostRecordConfig } from '@/presentation/entity-configs/post/post.record'
import { mapPost, usePageQuery } from '@/application/queries/post.queries'
import type { Post } from '@/domain/entities/post/post.model'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function PageRecordComposition() {
  const { slug = '' } = useParams<{ slug: string }>()
  const query = usePageQuery(slug)
  const me = useCurrentUserQuery()
  const page = query.data?.data ? mapPost(query.data.data as Post) : null

  return (
    <RecordSurface
      config={page ? buildPostRecordConfig(page, {
        actions: me.data?.data?.role === 'ADMIN'
          ? <ActionLink to={`/compose?page=${page.slug}`} variant="outline">Edit page</ActionLink>
          : undefined,
      }) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Page not found.' : null}
    />
  )
}
