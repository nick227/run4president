import { useLocation } from 'react-router-dom'
import { useContestsQuery } from '@/application/queries/contest.queries'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildContestCollectionConfig } from '@/presentation/entity-configs/contest/contest.collection'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { SectionNavigation } from '@/presentation/ui/navigation/SectionNavigation'
import { routePath } from '@/app/routing/routeManifest'

export function ContestCollectionComposition() {
  const { pathname } = useLocation()
  const invitations = pathname.endsWith('/invitations')
  const query = useContestsQuery(invitations ? { inbox: true } : { mine: true })
  const items = query.data?.pages.flatMap((page) => page.data) ?? []
  const title = invitations ? 'Election invitations' : 'Elections you created'
  const description = invitations
    ? 'Accept or decline invitations for your campaign to appear in an office election.'
    : 'Manage drafts, active elections, review windows, and election history.'
  usePageBreadcrumbs(invitations
    ? [{ label: 'Inbox', to: '/inbox' }, { label: 'Election invitations' }]
    : [{ label: 'Me', to: '/me' }, { label: 'My elections' }])

  return (
    <div className="space-y-5">
      {invitations ? <SectionNavigation label="Inbox sections" items={[{ label: 'Notifications', to: routePath('inbox.index'), routeIds: ['inbox.index'] }, { label: 'Election invitations', to: routePath('inbox.invitations'), routeIds: ['inbox.invitations'] }]} /> : null}
      <header className="space-y-2"><h1 className="h1">{title}</h1><p className="text-sm text-muted-foreground">{description}</p></header>
      <CollectionSurface
        config={buildContestCollectionConfig()}
        items={items}
        isLoading={query.isLoading}
        isFetchingMore={query.isFetchingNextPage}
        hasMore={query.hasNextPage}
        onLoadMore={() => query.fetchNextPage()}
        errorMessage={query.error ? 'Could not load elections.' : null}
      />
    </div>
  )
}
