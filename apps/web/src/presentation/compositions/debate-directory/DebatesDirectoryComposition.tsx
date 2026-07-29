import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildDebateCollectionConfig } from '@/presentation/entity-configs/debate/debate.collection'
import { mapDebate, useDebatesQuery } from '@/application/queries/debate.queries'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function DebatesDirectoryComposition() {
  const directory = useDebatesQuery()
  const config = {
    ...buildDebateCollectionConfig(),
    headerAction: <ActionLink to="/debates/new">Start a debate</ActionLink>,
  }
  const items = (directory.data?.pages.flatMap((page) => page.data) ?? []).map(mapDebate)

  return (
    <CollectionSurface
      config={config}
      items={items}
      isLoading={directory.isLoading}
      isFetchingMore={directory.isFetchingNextPage}
      hasMore={directory.hasNextPage}
      onLoadMore={() => directory.fetchNextPage()}
      errorMessage={directory.error ? 'Could not load debates.' : null}
    />
  )
}
