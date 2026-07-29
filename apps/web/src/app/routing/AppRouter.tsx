import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthGuard } from '@/app/routing/AuthGuard'
import { GuestGuard } from '@/app/routing/GuestGuard'
import { Shell } from '@/app/shell/Shell'
import { LoginComposition } from '@/presentation/compositions/authentication/LoginComposition'
import { RegisterComposition } from '@/presentation/compositions/authentication/RegisterComposition'
import { RecoverComposition } from '@/presentation/compositions/authentication/RecoverComposition'
import { RecoverConfirmComposition } from '@/presentation/compositions/authentication/RecoverConfirmComposition'
import { RiverComposition } from '@/presentation/compositions/river/RiverComposition'
import { CandidateHeadquartersComposition } from '@/presentation/compositions/candidate-headquarters/CandidateHeadquartersComposition'
import { CandidateDirectoryComposition } from '@/presentation/compositions/candidate-headquarters/CandidateDirectoryComposition'
import { CampaignHomeComposition } from '@/presentation/compositions/campaign-home/CampaignHomeComposition'
import { PollDirectoryComposition } from '@/presentation/compositions/poll-directory/PollDirectoryComposition'
import { PollRecordComposition } from '@/presentation/compositions/poll-record/PollRecordComposition'
import { PollParticipationComposition } from '@/presentation/compositions/poll-participation/PollParticipationComposition'
import { PostComposerComposition } from '@/presentation/compositions/post-composer/PostComposerComposition'
import { PostRecordComposition } from '@/presentation/compositions/post-record/PostRecordComposition'
import { PartyRecordComposition } from '@/presentation/compositions/party-record/PartyRecordComposition'
import { DebateRecordComposition } from '@/presentation/compositions/debate-record/DebateRecordComposition'
import { ElectionsListComposition } from '@/presentation/compositions/elections/ElectionsListComposition'
import { ElectionRecordComposition } from '@/presentation/compositions/elections/ElectionRecordComposition'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<GuestGuard />}>
          <Route path="/login" element={<LoginComposition />} />
          <Route path="/register" element={<RegisterComposition />} />
          <Route path="/auth/recover" element={<RecoverComposition />} />
          <Route path="/auth/recover/confirm" element={<RecoverConfirmComposition />} />
        </Route>

        <Route element={<AuthGuard />}>
          <Route element={<Shell />}>
            <Route index element={<RiverComposition />} />
            <Route path="/campaigns" element={<CandidateDirectoryComposition />} />
            <Route path="/campaigns/:campaignId" element={<CandidateHeadquartersComposition />} />
            <Route path="/onboarding" element={<CampaignHomeComposition />} />
            <Route path="/compose" element={<PostComposerComposition />} />
            <Route path="/capture" element={<Navigate to="/compose?mode=video&to=profile" replace />} />
            <Route path="/posts/:postId" element={<PostRecordComposition />} />
            <Route path="/parties/:partyId" element={<PartyRecordComposition />} />
            <Route path="/debates/:debateId" element={<DebateRecordComposition />} />
            <Route path="/elections" element={<ElectionsListComposition />} />
            <Route path="/elections/:electionId" element={<ElectionRecordComposition />} />
            <Route path="/polls" element={<PollDirectoryComposition />} />
            <Route path="/polls/:pollId" element={<PollRecordComposition />} />
            <Route path="/polls/:pollId/take" element={<PollParticipationComposition />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
