import { useQuery } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function usePost(postId: string) {
  return useQuery({
    queryKey: ['post', postId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/posts/{postId}', {
        params: { path: { postId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(postId),
  })
}

export function useParty(partyId: string) {
  return useQuery({
    queryKey: ['party', partyId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/parties/{partyId}', {
        params: { path: { partyId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(partyId),
  })
}

export function useDebate(debateId: string) {
  return useQuery({
    queryKey: ['debate', debateId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/debates/{debateId}', {
        params: { path: { debateId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(debateId),
  })
}
