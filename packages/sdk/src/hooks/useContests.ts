import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { components } from '../generated/types'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

type CreateContestInput = components['schemas']['CreateContestInput']
type UpdateContestInput = components['schemas']['UpdateContestInput']

export function useContests(params: { status?: string; kind?: 'OFFICE_ELECTION' | 'PREFERENCE' | 'AWARD' | 'RANKING'; categoryTopicId?: string; mine?: boolean; inbox?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: ['contests', 'list', params],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/contests', {
        params: { query: { cursor: pageParam, limit: 20, ...params } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
  })
}

export function useContest(contestId: string) {
  return useQuery({
    queryKey: ['contest', contestId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/contests/{contestId}', { params: { path: { contestId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(contestId),
  })
}

export function useContestOptions(contestId: string) {
  return useQuery({
    queryKey: ['contest', contestId, 'options'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/contests/{contestId}/options', { params: { path: { contestId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(contestId),
  })
}

export function useContestResults(contestId: string) {
  return useQuery({
    queryKey: ['contest', contestId, 'results'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/contests/{contestId}/results', { params: { path: { contestId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(contestId),
  })
}

export function useContestEligibility(contestId: string, enabled = true) {
  return useQuery({
    queryKey: ['contest', contestId, 'eligibility'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/contests/{contestId}/eligibility', { params: { path: { contestId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(contestId) && enabled,
  })
}

export function useCreateContest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateContestInput) => {
      const { data, error, response } = await getApiClient().POST('/contests', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contests'] }),
  })
}

export function useUpdateContest(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: UpdateContestInput) => {
      const { data, error, response } = await getApiClient().PATCH('/contests/{contestId}', { params: { path: { contestId } }, body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contest', contestId] })
      qc.invalidateQueries({ queryKey: ['contests'] })
    },
  })
}

export function usePublishContest(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/publish', { params: { path: { contestId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contest', contestId] }),
  })
}

export function useAddContestOption(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { campaignId?: string; optionType?: 'CAMPAIGN' | 'LOCAL_ENTRY'; label?: string; source?: 'CREATOR' | 'THIRD_PARTY'; description?: string }) => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/options', {
        params: { path: { contestId } },
        body: { ...body, optionType: body.optionType ?? 'CAMPAIGN', source: body.source ?? 'CREATOR' },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contest', contestId] }),
  })
}

export function useSelfNominateContest(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/self-nomination', {
        params: { path: { contestId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contest', contestId] })
      qc.invalidateQueries({ queryKey: ['contest', contestId, 'options'] })
      qc.invalidateQueries({ queryKey: ['contests'] })
    },
  })
}

export function useContestOptionAction(contestId: string, optionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (action: 'consent' | 'decline' | 'admit' | 'reject' | 'withdraw') => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/options/{optionId}/{action}', {
        params: { path: { contestId, optionId, action } }, body: {},
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contest', contestId] })
      qc.invalidateQueries({ queryKey: ['contest', contestId, 'options'] })
      qc.invalidateQueries({ queryKey: ['contests'] })
    },
  })
}

export function useCastContestBallot(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (contestOptionId: string) => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/ballots', {
        params: { path: { contestId } }, body: { contestOptionId, requestId: crypto.randomUUID() },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contest', contestId] })
      qc.invalidateQueries({ queryKey: ['contest', contestId, 'eligibility'] })
      qc.invalidateQueries({ queryKey: ['contest', contestId, 'results'] })
    },
  })
}

export function useCertifyContest(contestId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/contests/{contestId}/certify', {
        params: { path: { contestId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contest', contestId] })
      qc.invalidateQueries({ queryKey: ['contest', contestId, 'results'] })
      qc.invalidateQueries({ queryKey: ['contests'] })
    },
  })
}

export function useCampaignContestParticipations(campaignId: string) {
  return useQuery({
    queryKey: ['campaign', campaignId, 'contest-participations'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/campaigns/{campaignId}/contest-participations', { params: { path: { campaignId } } })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(campaignId),
  })
}
