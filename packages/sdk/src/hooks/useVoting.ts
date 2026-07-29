import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useVoteEligibility(campaignId: string, opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['vote-eligibility', campaignId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/campaigns/{campaignId}/votes/eligibility', {
        params: { path: { campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(campaignId) && (opts?.enabled ?? true),
  })
}

export function useCastCandidateVote(campaignId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body?: { requestId?: string }) => {
      const { data, error, response } = await getApiClient().POST('/campaigns/{campaignId}/votes', {
        params: { path: { campaignId } },
        body: body ?? {},
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vote-eligibility', campaignId] })
    },
  })
}
