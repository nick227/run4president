import {
  useCampaign,
  useCampaignByHandle,
  useCampaignPollResponses,
  useCampaigns,
} from '@project/sdk'
import type { Candidate, CandidateSummary } from '@/domain/entities/candidate/candidate.model'

export function useCandidateQuery(campaignId: string) {
  return useCampaign(campaignId)
}

export function useCandidateByHandleQuery(handle: string) {
  return useCampaignByHandle(handle)
}

export function useCandidateDirectoryQuery(params?: {
  q?: string
  status?: CandidateSummary['status']
  partyId?: string
  independent?: boolean
  answer?: string[]
}) {
  return useCampaigns(params)
}

export function useCandidatePollResponsesQuery(campaignId: string) {
  return useCampaignPollResponses(campaignId)
}

export function mapCampaignToCandidate(data: {
  id: string
  handle: string
  publicName: string
  slogan?: string | null
  location?: string | null
  statement?: string | null
  status: Candidate['status']
  verificationStatus: Candidate['verificationStatus']
  currentPartyId?: string | null
  portraitMediaUrl?: string | null
  introVideoMediaUrl?: string | null
  launchedAt?: string | null
  ownerId: string
  version: number
}): Candidate {
  return {
    id: data.id,
    handle: data.handle,
    publicName: data.publicName,
    slogan: data.slogan,
    location: data.location,
    statement: data.statement,
    status: data.status,
    verificationStatus: data.verificationStatus,
    currentPartyId: data.currentPartyId,
    portraitMediaUrl: data.portraitMediaUrl,
    introVideoMediaUrl: data.introVideoMediaUrl,
    launchedAt: data.launchedAt,
    ownerId: data.ownerId,
    version: data.version,
  }
}

export function mapCampaignSummary(data: {
  id: string
  handle: string
  publicName: string
  slogan?: string | null
  location?: string | null
  status: CandidateSummary['status']
  verificationStatus?: CandidateSummary['verificationStatus']
  currentPartyId?: string | null
  portraitMediaUrl?: string | null
}): CandidateSummary {
  return {
    id: data.id,
    handle: data.handle,
    publicName: data.publicName,
    slogan: data.slogan,
    location: data.location,
    status: data.status,
    verificationStatus: data.verificationStatus,
    currentPartyId: data.currentPartyId,
    portraitMediaUrl: data.portraitMediaUrl,
  }
}
