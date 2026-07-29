export type PostFormat = 'SHORT' | 'STORY' | 'PAGE'

export type PostTopic = {
  id: string
  slug: string
  name: string
  description?: string | null
  parentId?: string | null
}

export type PostMedia = {
  id: string
  kind: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'FILE'
  url?: string | null
  thumbnailUrl?: string | null
  contentType?: string | null
  durationSeconds?: number | null
}

export type Post = {
  id: string
  authorType: 'CAMPAIGN' | 'SYSTEM'
  campaignId?: string | null
  author: {
    campaignId?: string | null
    displayName: string
    avatarUrl?: string | null
  }
  format: PostFormat
  title?: string | null
  slug?: string | null
  body?: string | null
  mediaIds: string[]
  media: PostMedia[]
  thumbnailMediaId?: string | null
  category?: PostTopic | null
  tags: PostTopic[]
  version: number
  visibility: string
  moderationState: string
  createdAt: string
  updatedAt: string
}
