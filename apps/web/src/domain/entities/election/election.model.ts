export type ElectionKind = 'PRESIDENTIAL_RANKING' | 'PARTY_LEADERSHIP'
export type ElectionStatus = 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'CERTIFIED' | 'CANCELED'

export type ElectionParticipation = {
  totalVotes: number
}

export type ElectionMyVotes = {
  voteCount: number
  byCampaign: Array<{ campaignId: string; voteCount: number }>
}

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
  participation?: ElectionParticipation
  myVotes?: ElectionMyVotes | null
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
  participation: ElectionParticipation
  myVotes?: ElectionMyVotes | null
  generatedAt: string
}

export type CurrentPresident = {
  electionId: string
  campaignId: string
  termStart: string
  termEnd: string
  voteCount: number
  termTotalVotes: number
  isProvisional: boolean
}
