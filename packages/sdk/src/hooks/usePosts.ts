import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

type CreatePostBody = {
  campaignId?: string
  body: string
  kind: 'TEXT' | 'IMAGE' | 'AUDIO' | 'VIDEO' | 'POLL_SHARE' | 'PARTY_UPDATE'
  visibility?: 'PUBLIC' | 'AUTHENTICATED'
  mediaIds?: string[]
  topicIds?: string[]
}

function optimisticRiverItem(input: CreatePostBody, id: string) {
  const now = new Date().toISOString()
  return {
    id: `optimistic:${id}`,
    sourceEntityType: 'Post',
    sourceEntityId: id,
    creatorType: 'CAMPAIGN' as const,
    creatorCampaignId: input.campaignId ?? null,
    partyId: null,
    publishedAt: now,
    visibility: input.visibility ?? 'PUBLIC',
    resolvedScore: null,
    renderKind: `post_${input.kind.toLowerCase()}`,
    renderPayload: {
      title: input.body,
      excerpt: input.body,
    },
    moderationState: 'CLEAN' as const,
  }
}

function prependRiverItem(current: any, item: any) {
  if (!current?.pages?.length) return current
  const pages = [...current.pages]
  pages[0] = { ...pages[0], data: [item, ...pages[0].data] }
  return { ...current, pages }
}

export function useCreatePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreatePostBody) => {
      const { data, error, response } = await getApiClient().POST('/posts', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ['river'] })
      const snapshots = queryClient.getQueriesData({ queryKey: ['river'] })
      const tempSourceId = crypto.randomUUID()
      const item = optimisticRiverItem(input, tempSourceId)

      for (const [key] of snapshots) {
        const params = (key as unknown[])[1] as { creatorCampaignId?: string } | undefined
        if (params?.creatorCampaignId && params.creatorCampaignId !== input.campaignId) continue
        queryClient.setQueryData(key, (current: any) => prependRiverItem(current, item))
      }
      return { snapshots, tempSourceId }
    },
    onError: (_error, _input, context) => {
      for (const [key, value] of context?.snapshots ?? []) queryClient.setQueryData(key, value)
    },
    onSuccess: (result, _input, context) => {
      const post = result.data
      if (!post) return
      for (const [key] of context?.snapshots ?? []) {
        queryClient.setQueryData(key, (current: any) => {
          if (!current?.pages) return current
          return {
            ...current,
            pages: current.pages.map((page: any) => ({
              ...page,
              data: page.data.map((item: any) =>
                item.sourceEntityId === context?.tempSourceId
                  ? { ...item, id: `optimistic:${post.id}`, sourceEntityId: post.id }
                  : item,
              ),
            })),
          }
        })
      }
      queryClient.setQueryData(['post', post.id], result)
    },
    onSettled: () => {
      // The in-process durable projector polls every second. Preserve the
      // optimistic card until it has had a chance to replace it.
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['river'] }), 1_500)
    },
  })
}

export function useUpdatePost(postId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { version: number; body?: string; visibility?: 'PUBLIC' | 'AUTHENTICATED' }) => {
      const { data, error, response } = await getApiClient().PATCH('/posts/{postId}', {
        params: { path: { postId } },
        body,
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: (data) => queryClient.setQueryData(['post', postId], data),
    onSettled: () => {
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['river'] }), 1_500)
    },
  })
}

export function useDeletePost(postId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await getApiClient().DELETE('/posts/{postId}', {
        params: { path: { postId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['river'] })
      const snapshots = queryClient.getQueriesData({ queryKey: ['river'] })
      for (const [key] of snapshots) {
        queryClient.setQueryData(key, (current: any) => {
          if (!current?.pages) return current
          return {
            ...current,
            pages: current.pages.map((page: any) => ({
              ...page,
              data: page.data.filter((item: any) => item.sourceEntityId !== postId),
            })),
          }
        })
      }
      return { snapshots }
    },
    onError: (_error, _input, context) => {
      for (const [key, value] of context?.snapshots ?? []) queryClient.setQueryData(key, value)
    },
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ['post', postId] })
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['river'] }), 1_500)
    },
  })
}
