import { randomUUID } from 'crypto'
import { RIVER_CONSUMER, RIVER_RENDER_KIND } from '@project/db'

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

export type RiverLifecycleState = 'UPCOMING' | 'ACTIVE' | 'PAUSED' | 'PAST' | 'CANCELED'

export function buildLifecycleRiverSnapshot(input: {
  sourceEntityType: string
  sourceEntityId: string
  lifecycleState: RiverLifecycleState
  creatorType?: 'CAMPAIGN' | 'SYSTEM'
  creatorCampaignId?: string | null
  partyId?: string | null
  publishedAt?: Date
  visibility?: 'PUBLIC' | 'AUTHENTICATED'
  title: string
  excerpt?: string | null
  startsAt?: Date | null
  endedAt?: Date | null
  topicIds?: string[]
  suppressed?: boolean
  payload?: Record<string, unknown>
  /** Override when entity type alone is not the card kind (defaults to Debate → debate). */
  renderKind?: string
}): PublicRiverSnapshot {
  const sourceKey = input.sourceEntityType.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  return {
    dedupeKey: `${sourceKey}:${input.sourceEntityId}`,
    sourceEntityType: input.sourceEntityType,
    creatorType: input.creatorType ?? 'SYSTEM',
    creatorCampaignId: input.creatorCampaignId,
    partyId: input.partyId,
    publishedAt: (input.publishedAt ?? new Date()).toISOString(),
    visibility: input.visibility ?? 'PUBLIC',
    renderKind: input.renderKind
      ?? (input.sourceEntityType === 'Debate' ? RIVER_RENDER_KIND.debate : sourceKey),
    topicIds: [...new Set(input.topicIds ?? [])],
    suppressed: input.suppressed,
    renderPayload: {
      schemaVersion: 1,
      lifecycleState: input.lifecycleState,
      title: input.title,
      excerpt: input.excerpt ?? null,
      startsAt: input.startsAt?.toISOString() ?? null,
      endedAt: input.endedAt?.toISOString() ?? null,
      ...input.payload,
    },
  }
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
      deliveries: { create: { consumer: RIVER_CONSUMER } },
    },
  })
}
