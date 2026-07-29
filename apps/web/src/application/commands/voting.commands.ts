import { useCastCandidateVote } from '@project/sdk'

export function useCastVoteCommand(campaignId: string) {
  return useCastCandidateVote(campaignId)
}
