import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useCampaigns(params?: {
  q?: string
  status?: string
  partyId?: string
  independent?: boolean
  answer?: string[]
  enabled?: boolean
}) {
  return useInfiniteQuery({
    queryKey: ['campaigns', 'list', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/campaigns', {
        params: {
          query: {
            cursor: pageParam,
            limit: 20,
            q: params?.q,
            status: params?.status as
              | 'DRAFT'
              | 'ACTIVE'
              | 'SUSPENDED_OWNER'
              | 'SUSPENDED_PLATFORM'
              | 'WITHDRAWN'
              | 'ARCHIVED'
              | undefined,
            partyId: params?.partyId,
            independent: params?.independent,
            answer: params?.answer,
          },
        },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled: params?.enabled ?? true,
  })
}

export function useCampaign(campaignId: string) {
  return useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/campaigns/{campaignId}', {
        params: { path: { campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(campaignId),
  })
}

export function useCampaignByHandle(handle: string) {
  return useQuery({
    queryKey: ['campaign', 'handle', handle.toLowerCase()],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/profiles/{handle}', {
        params: { path: { handle: handle.toLowerCase() } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(handle),
  })
}

export function useCampaignPosts(campaignId: string) {
  return useInfiniteQuery({
    queryKey: ['campaign', campaignId, 'posts'],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/campaigns/{campaignId}/posts', {
        params: { path: { campaignId }, query: { cursor: pageParam, limit: 20 } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(campaignId),
  })
}

export function useCampaignPollResponses(campaignId: string) {
  return useInfiniteQuery({
    queryKey: ['campaign', campaignId, 'poll-responses'],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/campaigns/{campaignId}/poll-responses', {
        params: { path: { campaignId }, query: { cursor: pageParam, limit: 20 } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(campaignId),
  })
}

export function useCreateCampaign() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { publicName: string; handle?: string; location?: string }) => {
      const { data, error, response } = await getApiClient().POST('/campaigns', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

export function useUpdateCampaign(campaignId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      publicName?: string
      statement?: string
      slogan?: string
      location?: string
      portraitMediaId?: string | null
      introVideoMediaId?: string | null
      version: number
    }) => {
      const { data, error, response } = await getApiClient().PATCH('/campaigns/{campaignId}', {
        params: { path: { campaignId } },
        body,
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['campaign', campaignId], updated)
      if (updated.data?.handle) {
        queryClient.setQueryData(
          ['campaign', 'handle', updated.data.handle.toLowerCase()],
          updated,
        )
      }
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
    },
  })
}

export function useLaunchCampaign(campaignId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/campaigns/{campaignId}/launch', {
        params: { path: { campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] })
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })
}
