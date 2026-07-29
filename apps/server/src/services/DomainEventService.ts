import { randomUUID } from 'crypto'

export type PublicRiverSnapshot = {
  dedupeKey: string
  sourceEntityType: string
  creatorType: 'CAMPAIGN' | 'SYSTEM'
  creatorCampaignId?: string | null
  partyId?: string | null
  publishedAt: string
  visibility: 'PUBLIC' | 'AUTHENTICATED'
  renderKind: string
  renderPayload: Record<string, unknown>
  topicIds?: string[]
  suppressed?: boolean
}

export async function appendRiverDomainEvent(
  tx: any,
  input: {
    eventType: string
    entityType: string
    entityId: string
    entityVersion: number
    river: PublicRiverSnapshot
  },
) {
  const now = new Date()
  return tx.domainEventOutbox.create({
    data: {
      eventType: input.eventType,
      eventVersion: 1,
      entityType: input.entityType,
      entityId: input.entityId,
      entityVersion: input.entityVersion,
      correlationId: randomUUID(),
      payloadJson: { river: input.river },
      occurredAt: now,
      publishedAt: now,
      deliveries: { create: { consumer: 'RIVER' } },
    },
  })
}
