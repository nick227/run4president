import { Landmark } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { useCandidateQuery, mapCampaignToCandidate } from '@/application/queries/candidate.queries'
import { useCurrentPresidentQuery } from '@/application/queries/election.queries'

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

// One current president at any given time — always the winner of whichever
// PRESIDENTIAL_RANKING term is in progress, or (during a gap between terms)
// the last certified term's winner. Term length is not a settled product
// decision yet (overlapping terms were considered and rejected because
// they'd dilute "one president at a time") — this reads whatever the
// backend currently resolves rather than assuming a fixed length.
export function CurrentPresidentHero() {
  const president = useCurrentPresidentQuery()
  const data = president.data?.data
  const campaign = useCandidateQuery(data?.campaignId ?? '')

  if (president.isLoading) {
    return <Skeleton className="h-32 w-full" />
  }

  if (!data) {
    return (
      <EmptyState
        icon={Landmark}
        title="No president yet"
        description="Once a presidential term is underway, the current leader will appear here."
      />
    )
  }

  const raw = campaign.data?.data
  const candidate = raw
    ? mapCampaignToCandidate({
        id: raw.id,
        handle: raw.handle,
        publicName: raw.publicName,
        slogan: raw.slogan,
        location: raw.location,
        statement: raw.statement,
        status: raw.status,
        verificationStatus: raw.verificationStatus,
        currentPartyId: raw.currentPartyId,
        portraitMediaUrl: raw.portraitMediaUrl,
        introVideoMediaUrl: raw.introVideoMediaUrl,
        launchedAt: raw.launchedAt,
        ownerId: raw.ownerId,
        version: raw.version,
      })
    : null

  return (
    <Link
      to={candidate ? `/${candidate.handle}` : `/campaigns/${data.campaignId}`}
      className="block rounded-lg border bg-accent/30 p-4 space-y-3 hover:bg-accent/50 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="micro" aria-hidden="true">
          Current President
        </p>
        <Badge tone={data.isProvisional ? 'warning' : 'success'}>
          {data.isProvisional ? 'Term in progress' : 'Certified'}
        </Badge>
      </div>

      {candidate ? (
        <CandidateIdentityBlock
          name={candidate.publicName}
          handle={candidate.handle}
          status={candidate.status}
          verificationStatus={candidate.verificationStatus}
          portraitUrl={candidate.portraitMediaUrl}
          location={candidate.location}
          size="lg"
        />
      ) : (
        <Skeleton className="h-12 w-full" />
      )}

      <p className="text-xs text-muted-foreground">
        Term: {formatDate(data.termStart)} – {formatDate(data.termEnd)} · {data.voteCount} vote
        {data.voteCount === 1 ? '' : 's'} leading · {data.termTotalVotes} vote
        {data.termTotalVotes === 1 ? '' : 's'} cast
      </p>
    </Link>
  )
}
