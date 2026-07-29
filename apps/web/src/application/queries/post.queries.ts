import { usePost } from '@project/sdk'
import type { Post } from '@/domain/entities/post/post.model'

export function usePostQuery(postId: string) {
  return usePost(postId)
}

export function mapPost(data: {
  id: string
  authorType: Post['authorType']
  campaignId?: string | null
  body?: string | null
  kind: Post['kind']
  mediaIds?: string[]
  createdAt: string
}): Post {
  return {
    id: data.id,
    authorType: data.authorType,
    campaignId: data.campaignId,
    body: data.body,
    kind: data.kind,
    mediaIds: data.mediaIds ?? [],
    createdAt: data.createdAt,
  }
}
