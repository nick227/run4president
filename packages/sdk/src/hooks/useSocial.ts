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

export function useReactions(subjectId: string) {
  return useQuery({
    queryKey: ['reactions', 'POST', subjectId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/reactions', {
        params: { query: { subjectType: 'POST', subjectId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(subjectId),
  })
}

export function useCreateReaction(subjectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (kind: string) => {
      const { data, error, response } = await getApiClient().POST('/reactions', {
        body: { subjectType: 'POST', subjectId, kind },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reactions', 'POST', subjectId] }),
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
