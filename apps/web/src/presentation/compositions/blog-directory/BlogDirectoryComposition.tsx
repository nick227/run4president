import { FileText } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useStoryDirectoryQuery, mapPost, useTopicsQuery } from '@/application/queries/post.queries'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Post } from '@/domain/entities/post/post.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { DirectoryEyebrow } from '@/presentation/ui/layout/DirectoryEyebrow'
import { DirectoryThumbnail } from '@/presentation/ui/layout/DirectoryThumbnail'
import { FilterChips } from '@/presentation/ui/navigation/FilterChips'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'

function config(): CollectionConfig<Post> {
  return {
    variant: 'directory',
    title: 'Stories',
    description: 'News, proposals, opinions, and ideas.',
    headerAction: (
      <ActionLink className="whitespace-nowrap" to="/compose?format=story">
        Write a story
      </ActionLink>
    ),
    emptyTitle: 'No stories yet',
    emptyDescription: 'Published stories will appear here.',
    getItemKey: (post) => post.id,
    renderItem: ({ item }) => {
      const thumbnail =
        item.media.find((media) => media.id === item.thumbnailMediaId) ?? item.media[0]
      const imageSrc =
        thumbnail?.thumbnailUrl || (thumbnail?.kind !== 'VIDEO' ? thumbnail?.url : null)
      const videoSrc =
        thumbnail?.kind === 'VIDEO' && thumbnail.url && !thumbnail.thumbnailUrl
          ? thumbnail.url
          : null
      return (
        <article className="directory-row">
          <DirectoryThumbnail
            src={imageSrc ? resolveMediaUrl(imageSrc) : null}
            videoSrc={videoSrc ? resolveMediaUrl(videoSrc) : null}
            alt={item.title ? `${item.title} preview` : ''}
            fallbackIcon={FileText}
          />
          <div className="directory-body">
            <DirectoryEyebrow
              owner={
                item.author.campaignId ? (
                  <CampaignNounLink campaignId={item.author.campaignId} fallback={item.author.displayName} className="text-xs font-medium" />
                ) : (
                  item.author.displayName
                )
              }
              typeLabel="Story"
              at={item.createdAt}
            />
            <div className="directory-header">
              <NounLink
                to={`/posts/${item.id}`}
                className="directory-title font-semibold text-foreground"
              >
                {item.title}
              </NounLink>
              {item.category ? (
                <Badge tone="muted" className="shrink-0">
                  {item.category.name}
                </Badge>
              ) : null}
            </div>
            <p className="directory-description">{item.body}</p>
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
  const selectedCategory = categories.find((category) => category.id === categoryId)
  usePageBreadcrumbs(selectedCategory
    ? [{ label: 'Stories', to: '/stories' }, { label: selectedCategory.name }]
    : [{ label: 'Stories' }])
  const items = (query.data?.pages.flatMap((page) => page.data) ?? []).map((post) =>
    mapPost(post as Post),
  )

  return (
    <div className="space-y-4">
      <FilterChips
        label="Story categories"
        value={categoryId}
        options={[
          { label: 'All' },
          ...categories.map((category) => ({ label: category.name, value: category.id })),
        ]}
        onChange={(category) => setParams(category ? { category } : {})}
      />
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
