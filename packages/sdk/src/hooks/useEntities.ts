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

export function useTopics(params: { q?: string; parentId?: string } = {}) {
  return useQuery({
    queryKey: ['topics', params],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/topics', {
        params: { query: params },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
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

export function useQuestions(params: {
  q?: string
  topicId?: string
  answerType?: string
  status?: 'DRAFT' | 'EDITORIAL_REVIEW' | 'ACTIVE' | 'REVISED' | 'DEPRECATED' | 'RESTRICTED'
  locale?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: ['questions', params],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/questions', {
        params: { query: params },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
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
