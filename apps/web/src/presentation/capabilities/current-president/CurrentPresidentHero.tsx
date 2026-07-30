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
    return <Skeleton className="h-72 w-full" />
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
      className="group relative block overflow-hidden rounded-lg border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface shadow-sm transition-[border-color,transform,box-shadow] hover:border-primary/40 hover:shadow-md active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Crown
        className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rotate-12 text-primary opacity-[0.05]"
        strokeWidth={1}
        aria-hidden="true"
      />

      <div className="space-y-6 p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-background text-primary shadow-sm">
              <Crown size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="micro text-foreground">Current President</p>
          </div>
          <Badge tone={data.isProvisional ? 'warning' : 'success'} className="shrink-0">
            {data.isProvisional ? 'Term in progress' : 'Certified'}
          </Badge>
        </div>

        {candidate ? (
          <div className="[&>div>div:first-child]:h-20 [&>div>div:first-child]:w-20 [&>div>div:first-child]:ring-4 [&>div>div:first-child]:ring-background sm:[&>div>div:first-child]:h-24 sm:[&>div>div:first-child]:w-24">
            <CandidateIdentityBlock
              name={candidate.publicName}
              handle={candidate.handle}
              status={candidate.status}
              eyebrow="Serving this presidential term"
              showStatus={false}
              verificationStatus={candidate.verificationStatus}
              portraitUrl={candidate.portraitMediaUrl}
              location={candidate.location}
              size="lg"
            />
          </div>
        ) : (
          <Skeleton className="h-24 w-full" />
        )}

        {candidate?.slogan ? (
          <blockquote className="max-w-lg text-lg font-semibold leading-snug tracking-tight text-foreground sm:text-xl">
            “{candidate.slogan}”
          </blockquote>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-primary/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              Leading with {data.voteCount} vote{data.voteCount === 1 ? '' : 's'}
            </p>
            <p>{formatDate(data.termStart)} – {formatDate(data.termEnd)}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">
            Meet the President
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  )
}
