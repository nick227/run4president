import { usePartyQuery, mapParty } from '@/application/queries/party.queries'
import { NounLink } from '@/presentation/ui/navigation/NounLink'

/** Resolves a party id to a linked display name for directory/river nouns. */
export function PartyNounLink({
  partyId,
  className,
  fallback = 'Party',
}: {
  partyId: string
  className?: string
  fallback?: string
}) {
  const query = usePartyQuery(partyId)
  const name = query.data?.data ? mapParty(query.data.data).name : fallback
  return (
    <NounLink to={`/parties/${partyId}`} className={className}>
      {query.isLoading ? fallback : name}
    </NounLink>
  )
}
