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
import { BlogDirectoryComposition } from '@/presentation/compositions/blog-directory/BlogDirectoryComposition'
import { PageRecordComposition } from '@/presentation/compositions/page-record/PageRecordComposition'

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

          <Route element={<AuthGuard />}>
            <Route index element={<RiverComposition />} />
            <Route path="/campaigns" element={<CandidateDirectoryComposition />} />
            <Route path="/onboarding" element={<CampaignHomeComposition />} />
            <Route path="/settings/profile" element={<CampaignHomeComposition />} />
            <Route path="/compose" element={<PostComposerComposition />} />
            <Route path="/capture" element={<Navigate to="/compose?mode=video&to=profile" replace />} />
            <Route path="/posts/:postId" element={<PostRecordComposition />} />
            <Route path="/stories" element={<BlogDirectoryComposition />} />
            <Route path="/pages/:slug" element={<PageRecordComposition />} />
            <Route path="/admin/pages/new" element={<Navigate to="/compose?format=page" replace />} />
            <Route path="/parties/:partyId" element={<PartyRecordComposition />} />
            <Route path="/debates" element={<DebatesDirectoryComposition />} />
            <Route path="/debates/new" element={<ChallengeCreateComposition />} />
            <Route path="/debates/:debateId" element={<DebateRecordComposition />} />
            <Route path="/challenges/:challengeId" element={<ChallengeRecordComposition />} />
            <Route path="/inbox" element={<InboxComposition />} />
            <Route path="/elections" element={<ElectionsListComposition />} />
            <Route path="/elections/:electionId" element={<ElectionRecordComposition />} />
            <Route path="/polls" element={<PollDirectoryComposition />} />
            <Route path="/polls/new" element={<PollCreateComposition />} />
            <Route path="/polls/:pollId" element={<PollRecordComposition />} />
            <Route path="/polls/:pollId/take" element={<PollParticipationComposition />} />
            <Route path="/polls/:pollId/my-response" element={<PollMyResponseComposition />} />
          </Route>

          <Route path="/campaigns/:campaignId" element={<LegacyCampaignRedirectComposition />} />
          <Route path="/:handle" element={<CandidateHeadquartersComposition />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
