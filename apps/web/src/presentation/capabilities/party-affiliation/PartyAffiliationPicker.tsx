import { usePartiesQuery, mapParty } from '@/application/queries/party.queries'
import { FilterChips } from '@/presentation/ui/navigation/FilterChips'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'

const INDEPENDENT = 'independent'

type Props = {
  value?: string | null
  onChange: (partyId: string | null) => void
  disabled?: boolean
}

/** Chip picker for campaign party affiliation (Independent or a live party). */
export function PartyAffiliationPicker({ value, onChange, disabled }: Props) {
  const partiesQuery = usePartiesQuery()
  const parties = (partiesQuery.data?.pages.flatMap((page) => page.data) ?? [])
    .map(mapParty)
    .filter((party) => party.status === 'ACTIVE')

  if (partiesQuery.isLoading) {
    return <Skeleton className="h-9 w-full" />
  }

  const selected = value ? value : INDEPENDENT

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Shown on your profile and used to filter the candidate directory.
      </p>
      <FilterChips
        label="Party affiliation"
        value={selected}
        options={[
          { label: 'Independent', value: INDEPENDENT },
          ...parties.map((party) => ({ label: party.name, value: party.id })),
        ]}
        onChange={(next) => {
          if (disabled) return
          onChange(!next || next === INDEPENDENT ? null : next)
        }}
      />
    </div>
  )
}
