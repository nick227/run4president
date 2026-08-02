import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPartyRecordConfig } from '@/presentation/entity-configs/party/party.record'
import { mapParty, usePartyQuery } from '@/application/queries/party.queries'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

export function PartyRecordComposition() {
  const { partyId } = useParams<{ partyId: string }>()
  const query = usePartyQuery(partyId!)
  const party = query.data?.data ? mapParty(query.data.data) : null
  usePageBreadcrumbs([
    { label: 'Discover', to: '/discover' },
    { label: 'Parties', to: '/discover/parties' },
    { label: party?.name ?? 'Party' },
  ])

  if (!party && !query.isLoading) {
    return <p className="text-muted-foreground">Party not found.</p>
  }

  return (
    <RecordSurface
      config={party ? buildPartyRecordConfig(party) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load party.' : null}
    />
  )
}
