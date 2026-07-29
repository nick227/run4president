import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildCandidateCollectionConfig } from '@/presentation/entity-configs/candidate/candidate.collection'
import {
  mapCampaignSummary,
  useCandidateDirectoryQuery,
} from '@/application/queries/candidate.queries'

export function CandidateDirectoryComposition() {
  const directory = useCandidateDirectoryQuery()
  const config = buildCandidateCollectionConfig()
  const items = (directory.data?.pages.flatMap((page) => page.data) ?? []).map(mapCampaignSummary)

  return (
    <CollectionSurface
      config={config}
      items={items}
      isLoading={directory.isLoading}
      isFetchingMore={directory.isFetchingNextPage}
      hasMore={directory.hasNextPage}
      onLoadMore={() => directory.fetchNextPage()}
      errorMessage={directory.error ? 'Could not load candidates.' : null}
    />
  )
}
