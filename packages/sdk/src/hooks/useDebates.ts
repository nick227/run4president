import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useDebates(params?: {
  campaignId?: string
  status?: 'SCHEDULED' | 'LIVE' | 'INTERRUPTED' | 'COMPLETED' | 'ARCHIVED' | 'CANCELED'
}) {
  return useInfiniteQuery({
    queryKey: ['debates', 'list', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/debates', {
        params: {
          query: {
            cursor: pageParam,
            limit: 20,
            campaignId: params?.campaignId,
            status: params?.status,
          },
        },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
  })
}

export function useDebateTranscript(debateId: string) {
  return useInfiniteQuery({
    queryKey: ['debate', debateId, 'transcript'],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/debates/{debateId}/transcript', {
        params: {
          path: { debateId },
          query: { cursor: pageParam, limit: 50 },
        },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(debateId),
  })
}

export function useSendDebateMessage(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { body: string; clientId?: string }) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/messages', {
        params: { path: { debateId } },
        body: input,
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId, 'transcript'] })
    },
  })
}

export function useStartDebate(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/start', {
        params: { path: { debateId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
    },
  })
}

export function usePauseDebate(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/pause', {
        params: { path: { debateId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
    },
  })
}

export function useCompleteDebate(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/complete', {
        params: { path: { debateId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
    },
  })
}

export function useCreateDebateChallenge() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { inviteeCampaignIds: string[]; topicId?: string; proposedAt?: string }) => {
      const { data, error, response } = await getApiClient().POST('/debate-challenges', {
        body,
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate-challenges'] })
    },
  })
}

export function useRespondToDebateChallenge(challengeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { action: 'ACCEPT' | 'DECLINE' | 'COUNTER'; counterProposedAt?: string }) => {
      const { data, error, response } = await getApiClient().POST('/debate-challenges/{challengeId}/respond', {
        params: { path: { challengeId } },
        body,
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate-challenges', challengeId] })
      queryClient.invalidateQueries({ queryKey: ['debate-challenges'] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
    },
  })
}
