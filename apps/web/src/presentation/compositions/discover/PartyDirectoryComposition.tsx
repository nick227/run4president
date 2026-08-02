import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { mapParty, usePartiesQuery } from '@/application/queries/party.queries'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Party } from '@/domain/entities/party/party.model'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

const config: CollectionConfig<Party> = {
  variant: 'directory',
  title: 'Parties',
  description: 'Political communities and their platforms.',
  emptyTitle: 'No parties yet',
  emptyDescription: 'Active parties will appear here.',
  getItemKey: (party) => party.id,
  renderItem: ({ item }) => <article className="directory-row"><div className="directory-body"><div className="directory-header"><NounLink to={`/parties/${item.id}`} className="directory-title font-semibold text-foreground">{item.name}</NounLink><Badge tone="muted">{item.status}</Badge></div>{item.platformStatement ? <p className="directory-description">{item.platformStatement}</p> : null}</div></article>,
}

export function PartyDirectoryComposition() {
  const query = usePartiesQuery()
  const items = (query.data?.pages.flatMap((page) => page.data) ?? []).map(mapParty).filter((party) => party.status === 'ACTIVE')
  usePageBreadcrumbs([{ label: 'Discover', to: '/discover' }, { label: 'Parties' }])
  return <CollectionSurface config={config} items={items} isLoading={query.isLoading} isFetchingMore={query.isFetchingNextPage} hasMore={query.hasNextPage} onLoadMore={() => query.fetchNextPage()} errorMessage={query.error ? 'Could not load parties.' : null} />
}
