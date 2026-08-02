import { Trophy } from 'lucide-react'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { useCandidateQuery, mapCampaignToCandidate } from '@/application/queries/candidate.queries'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

export function ElectionResultRow({
  campaignId,
  label,
  voteCount,
  rank,
}: {
  campaignId?: string | null
  label?: string
  voteCount: number
  rank: number
}) {
  const campaign = useCandidateQuery(campaignId ?? '')
  const raw = campaign.data?.data

  if (!campaignId) {
    return <article className="flex items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><span className="w-6 text-center text-sm font-semibold text-muted-foreground">{rank}</span><span className="font-medium">{label}</span></div><div className="flex items-center gap-2">{rank === 1 ? <Badge tone="success" className="gap-1"><Trophy size={12} /> Winner</Badge> : null}<span className="text-sm font-medium text-muted-foreground">{voteCount} vote{voteCount === 1 ? '' : 's'}</span></div></article>
  }

  if (campaign.isLoading || !raw) {
    return <Skeleton className="h-14 w-full" />
  }

  const candidate = mapCampaignToCandidate({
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

  return (
    <article className="flex items-center justify-between gap-3 py-2">
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted-foreground">
          {rank}
        </span>
        <CandidateIdentityBlock
          name={candidate.publicName}
          handle={candidate.handle}
          status={candidate.status}
          verificationStatus={candidate.verificationStatus}
          portraitUrl={candidate.portraitMediaUrl}
          location={candidate.location}
          nameHref={candidateProfilePath(candidate.handle)}
          showParty={false}
          size="sm"
        />
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        {candidate.currentPartyId ? (
          <PartyNounLink partyId={candidate.currentPartyId} className="text-xs" />
        ) : (
          <span className="text-xs text-muted-foreground">Independent</span>
        )}
        <div className="flex items-center gap-2">
          {rank === 1 ? (
            <Badge tone="success" className="gap-1">
              <Trophy size={12} /> Winner
            </Badge>
          ) : null}
          <span className="text-sm font-medium text-muted-foreground">
            {voteCount} vote{voteCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </article>
  )
}
