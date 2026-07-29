import { Link, useSearchParams } from 'react-router-dom'
import { useStoryDirectoryQuery, mapPost, useTopicsQuery } from '@/application/queries/post.queries'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Post } from '@/domain/entities/post/post.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

function config(): CollectionConfig<Post> {
  return {
    variant: 'directory',
    title: 'Stories',
    description: 'News, proposals, opinions, and ideas.',
    headerAction: <ActionLink className="whitespace-nowrap" to="/compose?format=story">Write a story</ActionLink>,
    emptyTitle: 'No stories yet',
    emptyDescription: 'Published stories will appear here.',
    getItemKey: (post) => post.id,
    renderItem: ({ item }) => {
      const thumbnail = item.media.find((media) => media.id === item.thumbnailMediaId) ?? item.media[0]
      return (
        <article className="grid grid-cols-[6rem_1fr] gap-4 py-2">
          {thumbnail?.kind === 'VIDEO' && thumbnail.url && !thumbnail.thumbnailUrl ? (
            <video
              src={resolveMediaUrl(thumbnail.url)}
              aria-label={`${item.title} video preview`}
              className="h-24 w-24 rounded-md object-cover"
              muted
              playsInline
              preload="metadata"
            />
          ) : thumbnail?.thumbnailUrl || thumbnail?.url ? (
            <img
              src={resolveMediaUrl(thumbnail.thumbnailUrl ?? thumbnail.url!)}
              alt=""
              className="h-24 w-24 rounded-md object-cover"
            />
          ) : <div className="h-24 w-24 rounded-md bg-muted" />}
          <div className="min-w-0 space-y-1">
            {item.category ? <Badge tone="muted">{item.category.name}</Badge> : null}
            <Link to={`/posts/${item.id}`} className="block font-semibold text-foreground hover:underline">
              {item.title}
            </Link>
            <p className="line-clamp-2 text-sm text-muted-foreground">{item.body}</p>
            <p className="micro">{item.author.displayName}</p>
          </div>
        </article>
      )
    },
  }
}

export function BlogDirectoryComposition() {
  const [params, setParams] = useSearchParams()
  const categoryId = params.get('category') ?? undefined
  const query = useStoryDirectoryQuery(categoryId)
  const topics = useTopicsQuery()
  const group = topics.data?.data?.find((topic) => topic.slug === 'blog-categories')
  const categories = topics.data?.data?.filter((topic) => topic.parentId === group?.id) ?? []
  const items = (query.data?.pages.flatMap((page) => page.data) ?? []).map((post) => mapPost(post as Post))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Story categories">
        <button className="text-sm underline-offset-4 hover:underline" onClick={() => setParams({})}>All</button>
        {categories.map((category) => (
          <button
            key={category.id}
            className="text-sm underline-offset-4 hover:underline"
            onClick={() => setParams({ category: category.id })}
          >
            {category.name}
          </button>
        ))}
      </div>
      <CollectionSurface
        config={config()}
        items={items}
        isLoading={query.isLoading}
        errorMessage={query.error ? 'Could not load stories.' : null}
        hasMore={query.hasNextPage}
        isFetchingMore={query.isFetchingNextPage}
        onLoadMore={() => void query.fetchNextPage()}
      />
    </div>
  )
}
