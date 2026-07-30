import { ArrowRight, Crown, Landmark } from 'lucide-react'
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
    return <Skeleton className="h-52 w-full" />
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
      className="group relative block overflow-hidden rounded-lg border border-primary/25 bg-surface shadow-sm transition-[border-color,background-color,transform] hover:border-primary/50 hover:bg-accent/30 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="h-1 bg-primary" aria-hidden="true" />
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Crown size={16} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="micro text-foreground">Current President</p>
              <p className="text-xs text-muted-foreground">Office of the Presidency</p>
            </div>
          </div>
          <Badge tone={data.isProvisional ? 'warning' : 'success'} className="shrink-0">
            {data.isProvisional ? 'Term in progress' : 'Certified'}
          </Badge>
        </div>

        {candidate ? (
          <CandidateIdentityBlock
            name={candidate.publicName}
            handle={candidate.handle}
            status={candidate.status}
            eyebrow="President of Run For President"
            showStatus={false}
            verificationStatus={candidate.verificationStatus}
            portraitUrl={candidate.portraitMediaUrl}
            location={candidate.location}
            size="lg"
          />
        ) : (
          <Skeleton className="h-16 w-full" />
        )}

        {candidate?.slogan ? (
          <blockquote className="line-clamp-2 border-l-2 border-primary pl-3 text-sm font-medium leading-relaxed text-foreground">
            “{candidate.slogan}”
          </blockquote>
        ) : null}

        <div className="flex flex-col gap-2 border-t pt-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            {formatDate(data.termStart)} – {formatDate(data.termEnd)} · {data.voteCount} vote
            {data.voteCount === 1 ? '' : 's'} leading · {data.termTotalVotes} cast
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-primary">
            View presidential profile
            <ArrowRight
              size={14}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  )
}
