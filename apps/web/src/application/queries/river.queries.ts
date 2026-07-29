import { useRiver } from '@project/sdk'
import type { RiverItem } from '@/domain/entities/river-item/river-item.model'

export function useRiverQuery(params?: { topicId?: string; partyId?: string; creatorCampaignId?: string; renderKind?: string; sourceEntityType?: string }) {
  return useRiver(params)
}

export function mapRiverItem(raw: {
  id: string
  sourceEntityType: string
  sourceEntityId: string
  creatorType: RiverItem['creatorType']
  creatorCampaignId?: string | null
  partyId?: string | null
  publishedAt: string
  renderKind: string
  renderPayload: unknown
}): RiverItem {
  return {
    id: raw.id,
    sourceEntityType: raw.sourceEntityType,
    sourceEntityId: raw.sourceEntityId,
    creatorType: raw.creatorType,
    creatorCampaignId: raw.creatorCampaignId,
    partyId: raw.partyId,
    publishedAt: raw.publishedAt,
    renderKind: raw.renderKind,
    renderPayload:
      raw.renderPayload && typeof raw.renderPayload === 'object'
        ? (raw.renderPayload as Record<string, unknown>)
        : {},
  }
}
