import { useVoteEligibility } from '@project/sdk'

export function useVoteEligibilityQuery(campaignId: string, opts?: { enabled?: boolean }) {
  return useVoteEligibility(campaignId, opts)
}
