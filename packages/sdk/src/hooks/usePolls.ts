import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function usePolls(params?: {
  status?: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED' | 'CANCELED'
  ownerCampaignId?: string
  ownerPartyId?: string
}) {
  return useInfiniteQuery({
    queryKey: ['polls', 'list', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/polls', {
        params: {
          query: {
            cursor: pageParam,
            limit: 20,
            status: params?.status,
            ownerCampaignId: params?.ownerCampaignId,
            ownerPartyId: params?.ownerPartyId,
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

export function usePoll(pollId: string) {
  return useQuery({
    queryKey: ['poll', pollId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/polls/{pollId}', {
        params: { path: { pollId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(pollId),
  })
}

export function usePollBySlug(slug: string) {
  return useQuery({
    queryKey: ['poll', 'slug', slug],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/polls/by-slug/{slug}', {
        params: { path: { slug } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(slug),
  })
}

export function useMyPollResponse(pollId: string) {
  return useQuery({
    queryKey: ['poll-response', pollId, 'me'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/polls/{pollId}/responses/me', {
        params: { path: { pollId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(pollId),
  })
}

export function useStartPollResponse(pollId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body?: { requestId?: string }) => {
      const { data, error, response } = await getApiClient().POST('/polls/{pollId}/responses', {
        params: { path: { pollId } },
        body: body ?? {},
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poll-response', pollId, 'me'] })
    },
  })
}

export function useSubmitPollAnswer(pollId: string, responseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { pollQuestionId: string; valueJson: unknown; requestId?: string }) => {
      const { data, error, response } = await getApiClient().POST(
        '/polls/{pollId}/responses/{responseId}/answers',
        {
          params: {
            path: { pollId, responseId },
            query: { pollQuestionId: input.pollQuestionId },
          },
          body: { valueJson: input.valueJson, requestId: input.requestId },
        },
      )
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poll-response', pollId, 'me'] })
    },
  })
}

export function useCompletePollResponse(pollId: string, responseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST(
        '/polls/{pollId}/responses/{responseId}/complete',
        { params: { path: { pollId, responseId } } },
      )
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poll-response', pollId, 'me'] })
      queryClient.invalidateQueries({ queryKey: ['poll', pollId] })
    },
  })
}
