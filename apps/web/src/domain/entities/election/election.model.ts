export type ElectionKind = 'PRESIDENTIAL_RANKING' | 'PARTY_LEADERSHIP'
export type ElectionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'CERTIFIED' | 'CANCELED'

export type Election = {
  id: string
  kind: ElectionKind
  partyId?: string | null
  windowStart: string
  windowEnd: string
  status: ElectionStatus
  resultState: string
  methodologyVersion?: string
  version: number
}

export type ElectionCandidate = {
  id: string
  electionId: string
  campaignId: string
  eligibilityStatus: string
  candidacyStatement?: string | null
}

export type RankedCandidate = {
  electionCandidateId: string
  campaignId: string
  voteCount: number
  rank: number
}

export type ElectionResults = {
  electionId: string
  resultState: string
  methodologyVersion: string
  candidates: RankedCandidate[]
  generatedAt: string
}

export type CurrentPresident = {
  electionId: string
  campaignId: string
  termStart: string
  termEnd: string
  voteCount: number
  isProvisional: boolean
}
