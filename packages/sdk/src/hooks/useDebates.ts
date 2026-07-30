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
    mutationFn: async (input: { body: string; clientId?: string; attachmentMediaId?: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ['river'] })
    },
  })
}

export function useCancelDebate(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/cancel', {
        params: { path: { debateId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['river'] })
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
      queryClient.invalidateQueries({ queryKey: ['river'] })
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
      queryClient.invalidateQueries({ queryKey: ['river'] })
    },
  })
}

export function useCreateDebateChallenge() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      inviteeCampaignIds: string[]
      title: string
      description?: string
      durationMinutes: number
      thumbnailMediaId?: string
      format?: 'ONE_ON_ONE' | 'GROUP'
      topicId?: string
      proposedAt?: string
      requestId?: string
    }) => {
      const { data, error, response } = await getApiClient().POST('/debate-challenges', {
        body: { format: 'ONE_ON_ONE', ...body },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate-challenges'] })
      queryClient.invalidateQueries({ queryKey: ['debates'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['river'] })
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
      queryClient.invalidateQueries({ queryKey: ['debate'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['river'] })
    },
  })
}

export function useRemoveDebateMessage(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (messageId: string) => {
      const { data, error, response } = await getApiClient().DELETE('/debates/{debateId}/messages/{messageId}', {
        params: { path: { debateId, messageId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId, 'transcript'] })
    },
  })
}

export function useMuteDebateParticipant(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/participants/{campaignId}/mute', {
        params: { path: { debateId, campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
    },
  })
}

export function useUnmuteDebateParticipant(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/participants/{campaignId}/unmute', {
        params: { path: { debateId, campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
    },
  })
}

export function useRemoveDebateParticipant(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/participants/{campaignId}/remove', {
        params: { path: { debateId, campaignId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
    },
  })
}

export function useSubmitDebateReaction(debateId: string) {
  return useMutation({
    mutationFn: async (kind: string) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/reactions', {
        params: { path: { debateId } },
        body: { kind },
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
  })
}

export function useAdvanceDebateRound(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/rounds/next', {
        params: { path: { debateId } },
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
    },
  })
}

export function useStartDebateRoundTimer(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { duration: number; activeSpeakerId?: string | null }) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/timer/start', {
        params: { path: { debateId } },
        body: input,
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId] })
    },
  })
}

export function useCastDebateAudienceVote(debateId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data, error, response } = await getApiClient().POST('/debates/{debateId}/vote', {
        params: { path: { debateId } },
        body: { campaignId },
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['debate', debateId, 'results'] })
    },
  })
}

export function useDebateResults(debateId: string) {
  return useQuery({
    queryKey: ['debate', debateId, 'results'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/debates/{debateId}/results', {
        params: { path: { debateId } },
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
  })
}

export function useDebateReports(debateId: string) {
  return useQuery({
    queryKey: ['debate', debateId, 'reports'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/debates/{debateId}/reports', {
        params: { path: { debateId } },
      })
      if (error) throwApiError((response as any).status, error as any)
      return data!
    },
  })
}

