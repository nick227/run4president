import { ArrowRight, Landmark } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { useCandidateQuery, mapCampaignToCandidate } from '@/application/queries/candidate.queries'
import { useCurrentPresidentQuery } from '@/application/queries/election.queries'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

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
    return <Skeleton className="h-[30rem] w-full" />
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
      to={candidate ? candidateProfilePath(candidate.handle) : `/campaigns/${data.campaignId}`}
      className="group block overflow-hidden rounded-lg border bg-background transition-[border-color,transform] hover:border-foreground/30 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <header className="flex items-baseline justify-between gap-4 border-b px-5 py-4">
        <p className="micro text-foreground">Current President</p>
        <p className="text-xs text-muted-foreground">Featured officeholder</p>
      </header>

      {candidate ? (
        <>
          <div className="[&>div]:block [&>div>div:first-child]:aspect-[16/10] [&>div>div:first-child]:h-auto [&>div>div:first-child]:w-full [&>div>div:first-child]:rounded-none [&>div>div:nth-child(2)]:px-5 [&>div>div:nth-child(2)]:pt-5">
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
          </div>

          <div className="space-y-4 px-5 pb-5 pt-6">
            <div className="space-y-2">
              <p className="micro">Campaign platform</p>
              {candidate.slogan ? (
                <p className="text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
                  {candidate.slogan}
                </p>
              ) : null}
              {candidate.statement ? (
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {candidate.statement}
                </p>
              ) : null}
            </div>

            <span className="inline-flex items-center gap-1.5 border-b border-primary/40 pb-0.5 text-sm font-semibold text-primary">
              View full presidential profile
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </div>
        </>
      ) : (
        <div className="p-5">
          <Skeleton className="h-80 w-full" />
        </div>
      )}
    </Link>
  )
}
