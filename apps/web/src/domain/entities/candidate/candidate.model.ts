export type CandidateStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'SUSPENDED_OWNER'
  | 'SUSPENDED_PLATFORM'
  | 'WITHDRAWN'
  | 'ARCHIVED'

export type VerificationStatus = 'NONE' | 'PENDING' | 'VERIFIED'

/** Full campaign aggregate for Record / owner flows. */
export type Candidate = {
  id: string
  handle: string
  publicName: string
  slogan?: string | null
  location?: string | null
  statement?: string | null
  status: CandidateStatus
  verificationStatus: VerificationStatus
  currentPartyId?: string | null
  portraitMediaUrl?: string | null
  introVideoMediaUrl?: string | null
  launchedAt?: string | null
  ownerId: string
  version: number
}

/** Directory / Collection card shape — matches CampaignSummary. */
export type CandidateSummary = {
  id: string
  handle: string
  publicName: string
  slogan?: string | null
  location?: string | null
  status: CandidateStatus
  verificationStatus?: VerificationStatus
  currentPartyId?: string | null
  portraitMediaUrl?: string | null
}
