export type Debate = {
  id: string
  format: string
  status: string
  startAt?: string | null
  startedAt?: string | null
  endedAt?: string | null
  lockAt?: string | null
  currentRound: number
  roundEndsAt?: string | null
  activeSpeakerId?: string | null
  topicId?: string | null
  visibility?: string
  moderationState?: string
  participants: Array<{ campaignId: string; status: string; publicName?: string; ownerId?: string; isMuted?: boolean }>
  version: number
}
