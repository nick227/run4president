import { mapDebate, useDebatesQuery } from '@/application/queries/debate.queries'
import { buildDebateCollectionConfig } from '@/presentation/entity-configs/debate/debate.collection'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'

type DebateRelationship = 'created' | 'participated'

export function CandidateDebates({
  campaignId,
  relationship,
}: {
  campaignId: string
  relationship: DebateRelationship
}) {
  const debates = useDebatesQuery({ campaignId })
  const items = (debates.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapDebate)
    .filter((debate) => {
      const created = debate.initiatorCampaignId === campaignId
      if (relationship === 'created') return created
      return (
        !created &&
        debate.participants.some(
          (participant) =>
            participant.campaignId === campaignId &&
            ['ACCEPTED', 'CONFIRMED'].includes(participant.status),
        )
      )
    })
  const base = buildDebateCollectionConfig()

  return (
    <CollectionSurface
      config={{
        ...base,
        title: undefined,
        description: undefined,
        emptyTitle:
          relationship === 'created'
            ? 'No public debates created yet'
            : 'No public debate participation yet',
        emptyDescription: undefined,
      }}
      items={items}
      isLoading={debates.isLoading}
      isFetchingMore={debates.isFetchingNextPage}
      hasMore={debates.hasNextPage}
      onLoadMore={() => debates.fetchNextPage()}
      errorMessage={debates.error ? 'Could not load debates.' : null}
    />
  )
}
