export type Debate = {
  id: string
  challengeId?: string | null
  initiatorCampaignId?: string | null
  title: string
  description?: string | null
  thumbnailMediaId?: string | null
  thumbnailMediaUrl?: string | null
  durationMinutes: number
  format: string
  status: string
  startAt?: string | null
  startedAt?: string | null
  endedAt?: string | null
  lockAt?: string | null
  currentRound: number
  roundEndsAt?: string | null
  activeSpeakerId?: string | null
  reactionCounts: Record<string, number>
  viewerCount: number
  topicId?: string | null
  visibility?: string
  moderationState?: string
  participants: Array<{ campaignId: string; status: string; publicName?: string; ownerId?: string; isMuted?: boolean }>
  version: number
}
