export type PollStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED' | 'CANCELED'
export type PollOwnerType = 'PLATFORM' | 'CAMPAIGN' | 'PARTY'

export type PollQuestionOption = {
  value: string
  label: string
  shortLabel?: string
  imageUrl?: string | null
}

export type PollQuestion = {
  id: string
  pollId: string
  questionVersionId: string
  order: number
  code?: string
  wording?: string
  answerType?: string
  options?: PollQuestionOption[] | null
  config?: { maxSelections?: number } | null
}

export type PollSummary = {
  id: string
  purpose?: string | null
  description?: string | null
  thumbnailMediaUrl?: string | null
  status: PollStatus
  ownerType: PollOwnerType
  ownerCampaignId?: string | null
  ownerPartyId?: string | null
  questionCount: number
  allowRevision: boolean
  resultVisibility: 'LIVE' | 'ON_CLOSE' | 'MANUAL'
  questions: PollQuestion[]
  slug?: string | null
  startAt?: string | null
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
