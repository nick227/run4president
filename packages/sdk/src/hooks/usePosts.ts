import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export type CreatePostBody = {
  campaignId?: string
  body: string
  format: 'SHORT' | 'STORY' | 'PAGE'
  title?: string
  slug?: string
  visibility?: 'PUBLIC' | 'AUTHENTICATED'
  mediaIds?: string[]
  categoryTopicId?: string
  tagTopicIds?: string[]
  thumbnailMediaId?: string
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
    renderKind: `post_${input.format.toLowerCase()}`,
    renderPayload: {
      postFormat: input.format,
      title: input.title ?? input.body,
      excerpt: input.body,
    },
    moderationState: 'CLEAN' as const,
  }
}

export function usePosts(params: { format?: 'SHORT' | 'STORY'; categoryId?: string } = {}) {
  return useInfiniteQuery({
    queryKey: ['posts', params],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/posts', {
        params: { query: { ...params, cursor: pageParam, limit: 20 } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
  })
}

export function usePageBySlug(slug: string) {
  return useQuery({
    queryKey: ['page', slug],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/pages/{slug}', {
        params: { path: { slug } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(slug),
  })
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
    mutationFn: async (body: {
      version: number
      title?: string
      slug?: string
      body?: string
      visibility?: 'PUBLIC' | 'AUTHENTICATED'
      mediaIds?: string[]
      categoryTopicId?: string
      tagTopicIds?: string[]
      thumbnailMediaId?: string
    }) => {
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
