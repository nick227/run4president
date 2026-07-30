import { usePollDirectoryQuery, mapPollSummary } from '@/application/queries/poll.queries'
import { buildPollCollectionConfig } from '@/presentation/entity-configs/poll/poll.collection'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'

export function CandidateCreatedPolls({ campaignId }: { campaignId: string }) {
  const polls = usePollDirectoryQuery({ ownerCampaignId: campaignId })
  const items = (polls.data?.pages.flatMap((page) => page.data) ?? []).map(mapPollSummary)
  const base = buildPollCollectionConfig()

  return (
    <CollectionSurface
      config={{
        ...base,
        title: undefined,
        description: undefined,
        headerAction: undefined,
        emptyTitle: 'No public polls created yet',
        emptyDescription: undefined,
      }}
      items={items}
      isLoading={polls.isLoading}
      isFetchingMore={polls.isFetchingNextPage}
      hasMore={polls.hasNextPage}
      onLoadMore={() => polls.fetchNextPage()}
      errorMessage={polls.error ? 'Could not load created polls.' : null}
    />
  )
}
