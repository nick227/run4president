import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useComments(subjectType: 'POST', subjectId: string) {
  return useQuery({
    queryKey: ['comments', subjectType, subjectId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/comments', {
        params: { query: { subjectType, subjectId, limit: 50 } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(subjectId),
  })
}

export function useCreateComment(subjectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error, response } = await getApiClient().POST('/comments', {
        body: { subjectType: 'POST', subjectId, body },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', 'POST', subjectId] }),
  })
}

export function useReactions(subjectId: string, subjectType = 'POST') {
  return useQuery({
    queryKey: ['reactions', subjectType, subjectId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/reactions', {
        params: { query: { subjectType, subjectId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(subjectId),
  })
}

export function useCreateReaction(subjectId: string, subjectType = 'POST') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (kind: string) => {
      const { data, error, response } = await getApiClient().POST('/reactions', {
        body: { subjectType, subjectId, kind },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reactions', subjectType, subjectId] }),
  })
}

export function useDeleteReaction(subjectId: string, subjectType = 'POST') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (reactionId: string) => {
      const { data, error, response } = await getApiClient().DELETE('/reactions/{reactionId}', {
        params: { path: { reactionId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reactions', subjectType, subjectId] }),
  })
}

export function useReportPost(subjectId: string) {
  return useMutation({
    mutationFn: async (details?: string) => {
      const { data, error, response } = await getApiClient().POST('/reports', {
        body: { subjectType: 'POST', subjectId, reasonCategory: 'OTHER', details },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
  })
}
