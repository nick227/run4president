import { useParties, useParty } from '@project/sdk'
import type { Party } from '@/domain/entities/party/party.model'

export function usePartyQuery(partyId: string) {
  return useParty(partyId)
}

export function usePartiesQuery(params?: { q?: string }) {
  return useParties(params)
}

export function mapParty(data: {
  id: string
  name: string
  handle: string
  platformStatement?: string | null
  leaderCampaignId?: string | null
  status: string
  version: number
}): Party {
  return {
    id: data.id,
    name: data.name,
    handle: data.handle,
    platformStatement: data.platformStatement,
    leaderCampaignId: data.leaderCampaignId,
    status: data.status,
    version: data.version,
  }
}
