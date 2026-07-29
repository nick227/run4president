import { useCreateCampaign, useLaunchCampaign, useUpdateCampaign } from '@project/sdk'

export function useCreateCandidateCommand() {
  return useCreateCampaign()
}

export function useUpdateCandidateCommand(campaignId: string) {
  return useUpdateCampaign(campaignId)
}

export function useLaunchCandidateCommand(campaignId: string) {
  return useLaunchCampaign(campaignId)
}
