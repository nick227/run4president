import { Navigate, useLocation, useParams } from 'react-router-dom'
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
import { CandidateCreatedPolls } from '@/presentation/capabilities/candidate-activity/CandidateCreatedPolls'
import { CandidateDebates } from '@/presentation/capabilities/candidate-activity/CandidateDebates'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { CandidateContests } from '@/presentation/capabilities/candidate-contests/CandidateContests'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'
import { NotFoundComposition } from '@/presentation/compositions/not-found/NotFoundComposition'
import { useCanonicalRoute } from '@/app/routing/useCanonicalRoute'

export function CandidateHeadquartersComposition() {
  const { handle } = useParams<{ handle: string }>()
  const location = useLocation()
  const campaign = useCandidateByHandleQuery(handle ?? '')
  const me = useCurrentUserQuery()
  useCanonicalRoute('discover.candidate', { handle: handle ?? '' }, Boolean(handle))

  const raw = campaign.data?.data
  const isOwnProfile = Boolean(raw?.ownerId && raw.ownerId === me.data?.data?.id)
  usePageBreadcrumbs(isOwnProfile
    ? [{ label: 'Me', to: '/me' }, { label: raw?.publicName ?? 'Public profile' }]
    : [{ label: 'Discover', to: '/discover' }, { label: 'Candidates', to: '/discover' }, { label: raw?.publicName ?? 'Candidate' }])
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
        introVideoAction:
          caps?.isOwner ? (
            <ActionLink
              to="/compose?mode=video&to=profile"
              state={{
                captureReturnTo: `${location.pathname}${location.search}${location.hash}`,
              }}
              variant={candidate.introVideoMediaUrl ? 'outline' : 'default'}
            >
              {candidate.introVideoMediaUrl ? 'Change intro video' : 'Record intro video'}
            </ActionLink>
          ) : undefined,
        extraSections: [
          {
            id: 'contests',
            title: 'Elections and community votes',
            content: <CandidateContests campaignId={candidate.id} />,
          },
          {
            id: 'posts',
            title: undefined,
            content: <ProfilePostFeed campaignId={candidate.id} isOwner={caps?.isOwner} />,
          },
          {
            id: 'polls-participated',
            title: 'Polls',
            content: <CandidatePollAnswers campaignId={candidate.id} />,
          },
          {
            id: 'polls-created',
            title: 'My Polls',
            content: <CandidateCreatedPolls campaignId={candidate.id} />,
          },
          {
            id: 'debates-participated',
            title: 'Debates',
            content: <CandidateDebates campaignId={candidate.id} relationship="participated" />,
          },
          {
            id: 'debates-created',
            title: 'My Debates',
            content: <CandidateDebates campaignId={candidate.id} relationship="created" />,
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

  return <Navigate to={candidateProfilePath(campaign.data.data.handle)} replace />
}

/** Resolves only a real historical handle; unknown root paths remain 404s. */
export function LegacyHandleRedirectComposition() {
  const { handle = '' } = useParams<{ handle: string }>()
  const campaign = useCandidateByHandleQuery(handle)

  if (campaign.isLoading) return <p className="text-sm text-muted-foreground">Resolving profile…</p>
  if (!campaign.data?.data) return <NotFoundComposition />
  return <Navigate to={candidateProfilePath(campaign.data.data.handle)} replace />
}
