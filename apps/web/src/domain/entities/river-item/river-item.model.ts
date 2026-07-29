export type RiverItem = {
  id: string
  sourceEntityType: string
  sourceEntityId: string
  creatorType: 'CAMPAIGN' | 'SYSTEM'
  creatorCampaignId?: string | null
  partyId?: string | null
  publishedAt: string
  renderKind: string
  renderPayload: Record<string, unknown>
}
