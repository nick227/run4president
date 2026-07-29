export type PollStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED' | 'CANCELED'
export type PollOwnerType = 'PLATFORM' | 'CAMPAIGN' | 'PARTY'

export type PollQuestion = {
  id: string
  pollId: string
  questionVersionId: string
  order: number
  wording?: string
  answerType?: string
  options?: Array<{ value: string; label: string; imageUrl?: string | null }> | null
  config?: { maxSelections?: number } | null
}

export type PollSummary = {
  id: string
  purpose?: string | null
  status: PollStatus
  ownerType: PollOwnerType
  ownerCampaignId?: string | null
  ownerPartyId?: string | null
  questionCount: number
  slug?: string | null
}

export type Poll = {
  id: string
  purpose?: string | null
  description?: string | null
  thumbnailMediaUrl?: string | null
  status: PollStatus
  ownerType: PollOwnerType
  ownerCampaignId?: string | null
  allowRevision: boolean
  allowPartialCompletion: boolean
  questions: PollQuestion[]
  slug?: string | null
}
