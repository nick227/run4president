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

export function useCreatePoll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      ownerType: 'PLATFORM' | 'CAMPAIGN' | 'PARTY'
      ownerCampaignId?: string
      ownerPartyId?: string
      purpose?: string
      description?: string
      thumbnailMediaId?: string
      audience?: 'PUBLIC' | 'AUTHENTICATED'
      allowPartialCompletion?: boolean
      allowRevision?: boolean
      questions: Array<{
        questionVersionId?: string
        order: number
        config?: { maxSelections?: number }
        newQuestion?: {
          wording: string
          answerType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'RATING' | 'LONG_TEXT'
          options?: Array<{ value?: string; label?: string; imageMediaId?: string }>
          ratingMax?: 5 | 10
        }
      }>
    }) => {
      const { data, error, response } = await getApiClient().POST('/polls', {
        body: {
          ...input,
          allowPartialCompletion: input.allowPartialCompletion ?? true,
          allowRevision: input.allowRevision ?? false,
        },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['polls', 'list'] })
    },
  })
}

export function usePublishPoll(pollId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/polls/{pollId}/publish', {
        params: { path: { pollId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poll', pollId] })
      queryClient.invalidateQueries({ queryKey: ['polls', 'list'] })
    },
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

export function useMyPollResponse(pollId: string, enabled = true) {
  return useQuery({
    queryKey: ['poll-response', pollId, 'me'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/polls/{pollId}/responses/me', {
        params: { path: { pollId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(pollId) && enabled,
  })
}

export function usePollResults(pollId: string, enabled = true) {
  return useQuery({
    queryKey: ['poll', pollId, 'results'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/polls/{pollId}/results', {
        params: { path: { pollId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(pollId) && enabled,
    retry: false,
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
      queryClient.invalidateQueries({ queryKey: ['campaign'] })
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
      queryClient.invalidateQueries({ queryKey: ['campaign'] })
    },
  })
}

export function useInlinePollVote(pollId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { valueJson: unknown; requestId?: string }) => {
      const requestId = input.requestId ?? crypto.randomUUID()
      const { data, error, response } = await getApiClient().POST('/polls/{pollId}/vote', {
        params: { path: { pollId } },
        body: { valueJson: input.valueJson, requestId },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ['river'] })
      const previous = queryClient.getQueriesData({ queryKey: ['river'] })
      queryClient.setQueriesData({ queryKey: ['river'] }, (current: any) => {
        if (!current?.pages) return current
        return {
          ...current,
          pages: current.pages.map((page: any) => ({
            ...page,
            data: page.data.map((item: any) => item.sourceEntityType === 'Poll' && item.sourceEntityId === pollId
              ? {
                  ...item,
                  renderPayload: {
                    ...item.renderPayload,
                    sampleSize: (typeof item.renderPayload?.sampleSize === 'number'
                      ? item.renderPayload.sampleSize
                      : 0) + 1,
                    questions: Array.isArray(item.renderPayload?.questions)
                      ? item.renderPayload.questions.map((question: any) => {
                          if (question.pollQuestionId !== item.renderPayload.pollQuestionId) return question
                          const key = JSON.stringify(input.valueJson)
                          return {
                            ...question,
                            tally: {
                              ...question.tally,
                              [key]: (question.tally?.[key] ?? 0) + 1,
                            },
                          }
                        })
                      : item.renderPayload?.questions,
                    viewerVotePending: true,
                    viewerVote: input.valueJson,
                  },
                }
              : item),
          })),
        }
      })
      return { previous }
    },
    onError: (_error, _input, context) => {
      for (const [key, value] of context?.previous ?? []) queryClient.setQueryData(key, value)
    },
    onSuccess: (result) => {
      const recorded = result.data!
      queryClient.setQueryData(['poll-response', pollId, 'me'], { data: recorded.response })
      queryClient.setQueriesData({ queryKey: ['river'] }, (current: any) => {
        if (!current?.pages) return current
        return {
          ...current,
          pages: current.pages.map((page: any) => ({
            ...page,
            data: page.data.map((item: any) => item.sourceEntityType === 'Poll' && item.sourceEntityId === pollId
              ? {
                  ...item,
                  renderPayload: {
                    ...item.renderPayload,
                    sampleSize: recorded.sampleSize,
                    questions: recorded.questions,
                    resultsVisible: recorded.resultsVisible,
                    viewerVotePending: false,
                    viewerVote: recorded.response.answers?.find((answer: any) => answer.isCurrent)?.valueJson,
                  },
                }
              : item),
          })),
        }
      })
    },
  })
}
