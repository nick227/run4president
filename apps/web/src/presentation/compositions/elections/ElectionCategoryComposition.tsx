import { useParams } from 'react-router-dom'
import { useContestsQuery } from '@/application/queries/contest.queries'
import { useTopicsQuery } from '@/application/queries/post.queries'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildContestCollectionConfig } from '@/presentation/entity-configs/contest/contest.collection'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'
import { useCanonicalRoute } from '@/app/routing/useCanonicalRoute'

export function ElectionCategoryComposition() {
  const { categorySlug = '' } = useParams<{ categorySlug: string }>()
  const topics = useTopicsQuery()
  const group = topics.data?.data?.find((topic) => topic.slug === 'contest-categories')
  const category = topics.data?.data?.find((topic) => topic.parentId === group?.id && topic.slug === categorySlug)
  const contests = useContestsQuery({ categoryTopicId: category?.id })
  const items = contests.data?.pages.flatMap((page) => page.data) ?? []
  useCanonicalRoute('vote.election.category', { categorySlug })

  usePageBreadcrumbs([
    { label: 'Vote', to: '/vote' },
    { label: 'Elections', to: routePath('vote.elections') },
    { label: category?.name ?? 'Category' },
  ])

  if (!category && !topics.isLoading) return <p className="text-muted-foreground">Election category not found.</p>

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="micro">Election category</p>
        <h1 className="h1">{category?.name ?? 'Loading category…'}</h1>
        {category?.description ? <p className="text-sm text-muted-foreground">{category.description}</p> : null}
      </header>
      <CollectionSurface
        config={buildContestCollectionConfig(`${category?.name ?? ''} elections`)}
        items={items}
        isLoading={topics.isLoading || contests.isLoading}
        isFetchingMore={contests.isFetchingNextPage}
        hasMore={contests.hasNextPage}
        onLoadMore={() => contests.fetchNextPage()}
        errorMessage={contests.error ? 'Could not load elections in this category.' : null}
      />
    </div>
  )
}
