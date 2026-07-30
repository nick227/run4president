import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useNotifications(params?: { unreadOnly?: boolean }) {
  return useInfiniteQuery({
    queryKey: ['notifications', 'list', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/notifications', {
        params: { query: { cursor: pageParam, limit: 20, unreadOnly: params?.unreadOnly } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
  })
}

export function useUnreadNotificationCount(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/notifications/unread-count')
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: options?.enabled ?? true,
    refetchInterval: 15_000,
  })
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (notificationIds?: string[]) => {
      const { data, error, response } = await getApiClient().POST('/notifications/read', {
        body: notificationIds ? { notificationIds } : {},
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useDebateChallenge(challengeId: string) {
  return useQuery({
    queryKey: ['debate-challenges', challengeId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/debate-challenges/{challengeId}', {
        params: { path: { challengeId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(challengeId),
  })
}
