export type PostKind =
  | 'TEXT'
  | 'IMAGE'
  | 'AUDIO'
  | 'VIDEO'
  | 'POLL_SHARE'
  | 'DEBATE_ANNOUNCEMENT'
  | 'PARTY_UPDATE'
  | 'MILESTONE'

export type Post = {
  id: string
  authorType: 'CAMPAIGN' | 'SYSTEM'
  campaignId?: string | null
  body?: string | null
  kind: PostKind
  mediaIds: string[]
  createdAt: string
}
