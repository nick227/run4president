import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthGuard } from '@/app/routing/AuthGuard'
import { GuestGuard } from '@/app/routing/GuestGuard'
import { Shell } from '@/app/shell/Shell'
import { LoginComposition } from '@/presentation/compositions/authentication/LoginComposition'
import { RegisterComposition } from '@/presentation/compositions/authentication/RegisterComposition'
import { RecoverComposition } from '@/presentation/compositions/authentication/RecoverComposition'
import { RecoverConfirmComposition } from '@/presentation/compositions/authentication/RecoverConfirmComposition'
import { RiverComposition } from '@/presentation/compositions/river/RiverComposition'
import {
  CandidateHeadquartersComposition,
  LegacyCampaignRedirectComposition,
  LegacyHandleRedirectComposition,
} from '@/presentation/compositions/candidate-headquarters/CandidateHeadquartersComposition'
import { CandidateDirectoryComposition } from '@/presentation/compositions/candidate-headquarters/CandidateDirectoryComposition'
import { CampaignHomeComposition } from '@/presentation/compositions/campaign-home/CampaignHomeComposition'
import { PollDirectoryComposition } from '@/presentation/compositions/poll-directory/PollDirectoryComposition'
import { PollRecordComposition } from '@/presentation/compositions/poll-record/PollRecordComposition'
import { PollParticipationComposition } from '@/presentation/compositions/poll-participation/PollParticipationComposition'
import { PollMyResponseComposition } from '@/presentation/compositions/poll-my-response/PollMyResponseComposition'
import { PollCreateComposition } from '@/presentation/compositions/poll-create/PollCreateComposition'
import { PostComposerComposition } from '@/presentation/compositions/post-composer/PostComposerComposition'
import { PostRecordComposition } from '@/presentation/compositions/post-record/PostRecordComposition'
import { PartyRecordComposition } from '@/presentation/compositions/party-record/PartyRecordComposition'
import { DebateRecordComposition } from '@/presentation/compositions/debate-record/DebateRecordComposition'
import { DebatesDirectoryComposition } from '@/presentation/compositions/debate-directory/DebatesDirectoryComposition'
import { InboxComposition } from '@/presentation/compositions/inbox/InboxComposition'
import { ChallengeCreateComposition } from '@/presentation/compositions/challenge-create/ChallengeCreateComposition'
import { ChallengeRecordComposition } from '@/presentation/compositions/challenge-record/ChallengeRecordComposition'
import { ElectionsListComposition } from '@/presentation/compositions/elections/ElectionsListComposition'
import { ElectionRecordComposition } from '@/presentation/compositions/elections/ElectionRecordComposition'
import { ElectionCategoryComposition } from '@/presentation/compositions/elections/ElectionCategoryComposition'
import { ContestRecordComposition } from '@/presentation/compositions/contests/ContestRecordComposition'
import { ContestCreateComposition } from '@/presentation/compositions/contests/ContestCreateComposition'
import { ContestManageComposition } from '@/presentation/compositions/contests/ContestManageComposition'
import { ContestCollectionComposition } from '@/presentation/compositions/contests/ContestCollectionComposition'
import { BlogDirectoryComposition } from '@/presentation/compositions/blog-directory/BlogDirectoryComposition'
import { PageRecordComposition } from '@/presentation/compositions/page-record/PageRecordComposition'
import { DiscoverSectionComposition } from '@/presentation/compositions/discover/DiscoverSectionComposition'
import { PartyDirectoryComposition } from '@/presentation/compositions/discover/PartyDirectoryComposition'
import { VoteSectionComposition } from '@/presentation/compositions/vote/VoteSectionComposition'
import { MeComposition } from '@/presentation/compositions/me/MeComposition'
import { NotFoundComposition } from '@/presentation/compositions/not-found/NotFoundComposition'
import { LegacyContestCreateRedirectComposition, LegacyContestRedirectComposition, StaticCompatibilityRedirectComposition } from '@/presentation/compositions/compatibility/CompatibilityRedirectComposition'
import { routeDefinition, routePath } from '@/app/routing/routeManifest'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route element={<GuestGuard />}>
            <Route path="/login" element={<LoginComposition />} />
            <Route path="/register" element={<RegisterComposition />} />
            <Route path="/auth/recover" element={<RecoverComposition />} />
            <Route path="/auth/recover/confirm" element={<RecoverConfirmComposition />} />
          </Route>

          <Route path={routePath('vote.elections')} element={<ElectionsListComposition mode="elections" />} />
          <Route path={routeDefinition('vote.election.category').path} element={<ElectionCategoryComposition />} />
          <Route path={routeDefinition('vote.president.term').path} element={<ElectionRecordComposition />} />
          <Route path={routeDefinition('vote.election.record').path} element={<ContestRecordComposition canonicalType="election" />} />
          <Route path={routePath('vote.community')} element={<ElectionsListComposition mode="community" />} />
          <Route path={routeDefinition('vote.community.record').path} element={<ContestRecordComposition canonicalType="community" />} />
          <Route path={routePath('vote.results')} element={<ElectionsListComposition mode="results" />} />
          <Route path="/vote" element={<VoteSectionComposition />}>
            <Route index element={<ElectionsListComposition />} />
          </Route>
          <Route path={routePath('vote.polls')} element={<PollDirectoryComposition />} />
          <Route path={routeDefinition('vote.poll').path} element={<PollRecordComposition />} />

          <Route element={<AuthGuard />}>
            <Route index element={<RiverComposition />} />
            <Route path="/campaigns" element={<Navigate to="/discover" replace />} />
            <Route path="/discover" element={<DiscoverSectionComposition />}>
              <Route index element={<CandidateDirectoryComposition />} />
              <Route path="parties" element={<PartyDirectoryComposition />} />
              <Route path="debates" element={<DebatesDirectoryComposition />} />
            </Route>
            <Route path="/onboarding" element={<CampaignHomeComposition />} />
            <Route path="/settings/profile" element={<CampaignHomeComposition />} />
            <Route path="/compose" element={<PostComposerComposition />} />
            <Route path="/capture" element={<Navigate to="/compose?mode=video&to=profile" replace />} />
            <Route path="/posts/:postId" element={<PostRecordComposition />} />
            <Route path="/stories" element={<BlogDirectoryComposition />} />
            <Route path="/pages/:slug" element={<PageRecordComposition />} />
            <Route path="/admin/pages/new" element={<Navigate to="/compose?format=page" replace />} />
            <Route path="/parties/:partyId" element={<PartyRecordComposition />} />
            <Route path="/debates" element={<Navigate to="/discover/debates" replace />} />
            <Route path="/debates/new" element={<ChallengeCreateComposition />} />
            <Route path="/debates/:debateId" element={<DebateRecordComposition />} />
            <Route path="/challenges/:challengeId" element={<ChallengeRecordComposition />} />
            <Route path="/inbox" element={<InboxComposition />} />
            <Route path={routePath('vote.election.create')} element={<ContestCreateComposition defaultKind="OFFICE_ELECTION" />} />
            <Route path={routeDefinition('vote.election.manage').path} element={<ContestManageComposition canonicalType="election" />} />
            <Route path={routePath('vote.community.create')} element={<ContestCreateComposition defaultKind="PREFERENCE" />} />
            <Route path={routeDefinition('vote.community.manage').path} element={<ContestManageComposition canonicalType="community" />} />
            <Route path={routePath('inbox.invitations')} element={<ContestCollectionComposition />} />
            <Route path={routePath('me.elections')} element={<ContestCollectionComposition />} />
            <Route path={routePath('vote.poll.create')} element={<PollCreateComposition />} />
            <Route path={routeDefinition('vote.poll.take').path} element={<PollParticipationComposition />} />
            <Route path={routeDefinition('vote.poll.response').path} element={<PollMyResponseComposition />} />
            <Route path="/me" element={<MeComposition />} />
          </Route>

          <Route path="/contests" element={<StaticCompatibilityRedirectComposition />} />
          <Route path="/contests/new" element={<LegacyContestCreateRedirectComposition />} />
          <Route path="/contests/inbox" element={<StaticCompatibilityRedirectComposition />} />
          <Route path="/contests/invitations" element={<StaticCompatibilityRedirectComposition />} />
          <Route path="/contests/mine" element={<StaticCompatibilityRedirectComposition />} />
          <Route path="/contests/:contestId/manage" element={<LegacyContestRedirectComposition manage />} />
          <Route path="/contests/:contestId" element={<LegacyContestRedirectComposition />} />
          <Route path="/vote/polls" element={<StaticCompatibilityRedirectComposition />} />
          <Route path="/vote/elections/categories/:categorySlug" element={<StaticCompatibilityRedirectComposition />} />

          <Route path="/campaigns/:campaignId" element={<LegacyCampaignRedirectComposition />} />
          <Route path="/candidates/:handle" element={<CandidateHeadquartersComposition />} />
          <Route path="/:handle" element={<LegacyHandleRedirectComposition />} />

          <Route path="*" element={<NotFoundComposition />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
