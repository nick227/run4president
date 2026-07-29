import { Navigate, useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildCandidateRecordConfig } from '@/presentation/entity-configs/candidate/candidate.record'
import {
  mapCampaignToCandidate,
  useCandidateByHandleQuery,
  useCandidateQuery,
} from '@/application/queries/candidate.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useVoteEligibilityQuery } from '@/application/queries/voting.queries'
import { resolveCandidateCapabilities } from '@/application/permissions/candidate.permissions'
import { canReceiveVotes } from '@/domain/entities/candidate/candidate.permissions'
import { VoteControl } from '@/presentation/capabilities/vote-control/VoteControl'
import { ProfilePostFeed } from '@/presentation/capabilities/profile-posts/ProfilePostFeed'
import { CandidatePollAnswers } from '@/presentation/capabilities/candidate-poll-answers/CandidatePollAnswers'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function CandidateHeadquartersComposition() {
  const { handle } = useParams<{ handle: string }>()
  const campaign = useCandidateByHandleQuery(handle ?? '')
  const me = useCurrentUserQuery()

  const raw = campaign.data?.data
  const eligibility = useVoteEligibilityQuery(raw?.id ?? '', { enabled: Boolean(raw?.id) })
  if (!raw && !campaign.isLoading) {
    return <p className="text-muted-foreground">Campaign not found.</p>
  }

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

  const caps = candidate
    ? resolveCandidateCapabilities({
        candidate,
        viewerId: me.data?.data?.id,
        voteEligible: eligibility.data?.data?.canVoteNow ?? false,
      })
    : null

  const config = candidate
    ? buildCandidateRecordConfig({
        candidate,
        variant: caps?.isOwner ? 'owner' : 'public',
        voteAction: !caps?.isOwner && canReceiveVotes(candidate) ? (
          <VoteControl
            campaignId={candidate.id}
            canVote={Boolean(caps?.canVote)}
            canVoteNow={eligibility.data?.data?.canVoteNow}
            nextEligibleAt={eligibility.data?.data?.nextEligibleAt}
          />
        ) : undefined,
        launchAction:
          caps?.isOwner ? (
            <ActionLink
              to={candidate.status === 'DRAFT' ? '/onboarding' : '/settings/profile'}
              variant="outline"
              size="lg"
              className="primary-action"
            >
              {candidate.status === 'DRAFT' ? 'Continue launch' : 'Edit profile'}
            </ActionLink>
          ) : undefined,
        extraSections: [
          {
            id: 'poll-answers',
            title: 'Poll answers',
            content: <CandidatePollAnswers campaignId={candidate.id} />,
          },
          {
            id: 'posts',
            title: undefined,
            content: <ProfilePostFeed campaignId={candidate.id} isOwner={caps?.isOwner} />,
          },
        ],
      })
    : null

  return (
    <RecordSurface
      config={
        config ?? {
          variant: 'public',
          title: 'Campaign',
          sections: [],
        }
      }
      isLoading={campaign.isLoading}
      errorMessage={campaign.error ? 'Could not load campaign.' : null}
    />
  )
}

export function LegacyCampaignRedirectComposition() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const campaign = useCandidateQuery(campaignId ?? '')

  if (campaign.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading profile…</p>
  }
  if (!campaign.data?.data) {
    return <p className="text-sm text-muted-foreground">Campaign not found.</p>
  }

  return <Navigate to={`/${campaign.data.data.handle}`} replace />
}
