import { useSearchParams } from 'react-router-dom'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildCandidateCollectionConfig } from '@/presentation/entity-configs/candidate/candidate.collection'
import {
  mapCampaignSummary,
  useCandidateDirectoryQuery,
} from '@/application/queries/candidate.queries'
import { mapParty, usePartiesQuery } from '@/application/queries/party.queries'
import { FilterChips } from '@/presentation/ui/navigation/FilterChips'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

const INDEPENDENT = 'independent'

export function CandidateDirectoryComposition() {
  const [params, setParams] = useSearchParams()
  const partyId = params.get('partyId') ?? undefined
  const independent = params.get('independent') === 'true'

  const directory = useCandidateDirectoryQuery({
    partyId,
    independent: independent || undefined,
  })
  const partiesQuery = usePartiesQuery()
  const parties = (partiesQuery.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapParty)
    .filter((party) => party.status === 'ACTIVE')

  const config = buildCandidateCollectionConfig()
  const items = (directory.data?.pages.flatMap((page) => page.data) ?? []).map(mapCampaignSummary)
  const partyValue = independent ? INDEPENDENT : partyId
  const selectedParty = parties.find((party) => party.id === partyId)
  usePageBreadcrumbs(partyValue
    ? [{ label: 'Discover', to: '/discover' }, { label: 'Candidates', to: '/discover' }, { label: independent ? 'Independent' : selectedParty?.name ?? 'Party' }]
    : [{ label: 'Discover', to: '/discover' }, { label: 'Candidates' }])

  return (
    <div className="space-y-4">
      <FilterChips
        label="Filter candidates by party"
        value={partyValue}
        options={[
          { label: 'All parties' },
          { label: 'Independent', value: INDEPENDENT },
          ...parties.map((party) => ({ label: party.name, value: party.id })),
        ]}
        onChange={(nextParty) => {
          if (nextParty === INDEPENDENT) setParams({ independent: 'true' })
          else if (nextParty) setParams({ partyId: nextParty })
          else setParams({})
        }}
      />

      <CollectionSurface
        config={config}
        items={items}
        isLoading={directory.isLoading}
        isFetchingMore={directory.isFetchingNextPage}
        hasMore={directory.hasNextPage}
        onLoadMore={() => directory.fetchNextPage()}
        errorMessage={directory.error ? 'Could not load candidates.' : null}
      />
    </div>
  )
}
