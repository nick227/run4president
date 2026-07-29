import { usePageBySlug, usePost, usePosts, useTopics } from '@project/sdk'
import type { Post } from '@/domain/entities/post/post.model'

export function usePostQuery(postId: string) {
  return usePost(postId)
}

export function usePageQuery(slug: string) {
  return usePageBySlug(slug)
}

export function useStoryDirectoryQuery(categoryId?: string) {
  return usePosts({ format: 'STORY', categoryId })
}

export function useTopicsQuery() {
  return useTopics()
}

export function mapPost(data: any): Post {
  return {
    ...data,
    mediaIds: data.mediaIds ?? [],
    media: data.media ?? [],
    tags: data.tags ?? [],
    version: data.version ?? 1,
    visibility: data.visibility ?? 'PUBLIC',
    moderationState: data.moderationState ?? 'CLEAN',
    updatedAt: data.updatedAt ?? data.createdAt,
  }
}
