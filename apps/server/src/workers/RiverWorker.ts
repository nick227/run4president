import { db } from '@project/db'

const CONSUMER = 'RIVER'
const DEFAULT_MAX_ATTEMPTS = 5
const PROJECTABLE_VISIBILITIES = new Set(['PUBLIC', 'AUTHENTICATED'])

type PostEventPayload = {
  postId: string
  campaignId?: string | null
  creatorType?: 'CAMPAIGN' | 'SYSTEM'
  creatorDisplayName?: string | null
  creatorAvatarUrl?: string | null
  body?: string | null
  format: 'SHORT' | 'STORY' | 'PAGE'
  title?: string | null
  excerpt?: string | null
  slug?: string | null
  visibility: string
  moderationState: string
  deletedAt?: string | null
  publishedAt: string
  thumbnailUrl?: string | null
  mediaUrl?: string | null
  mediaKind?: string | null
  categoryId?: string | null
  categoryName?: string | null
  tags?: Array<{ id: string; slug: string; name: string }>
  topicIds?: string[]
}

type GenericRiverPayload = {
  river: {
    dedupeKey: string
    sourceEntityType: string
    creatorType: 'CAMPAIGN' | 'SYSTEM'
    creatorCampaignId?: string | null
    partyId?: string | null
    publishedAt: string
    sortAt?: string
    visibility: 'PUBLIC' | 'AUTHENTICATED'
    renderKind: string
    renderPayload: Record<string, unknown>
    topicIds?: string[]
    suppressed?: boolean
  }
}

function isPostPayload(value: unknown): value is PostEventPayload {
  if (!value || typeof value !== 'object') return false
  const payload = value as Record<string, unknown>
  return (
    typeof payload.postId === 'string' &&
    typeof payload.format === 'string' &&
    typeof payload.visibility === 'string' &&
    typeof payload.moderationState === 'string' &&
    typeof payload.publishedAt === 'string'
  )
}

function renderKind(format: string) {
  return `post_${format.toLowerCase()}`
}

function isGenericRiverPayload(value: unknown): value is GenericRiverPayload {
  if (!value || typeof value !== 'object') return false
  const river = (value as any).river
  return (
    river &&
    typeof river === 'object' &&
    typeof river.dedupeKey === 'string' &&
    typeof river.sourceEntityType === 'string' &&
    (river.creatorType === 'CAMPAIGN' || river.creatorType === 'SYSTEM') &&
    typeof river.publishedAt === 'string' &&
    (river.visibility === 'PUBLIC' || river.visibility === 'AUTHENTICATED') &&
    typeof river.renderKind === 'string' &&
    river.renderPayload &&
    typeof river.renderPayload === 'object'
  )
}

export class RiverWorker {
  private running = false

  async runBatch(opts: { limit?: number; maxAttempts?: number } = {}) {
    const maxAttempts = opts.maxAttempts ?? DEFAULT_MAX_ATTEMPTS
    const deliveries = await db.domainEventDelivery.findMany({
      where: {
        consumer: CONSUMER,
        processedAt: null,
        attempts: { lt: maxAttempts },
      },
      include: { event: true },
      orderBy: [{ event: { occurredAt: 'asc' } }, { id: 'asc' }],
      take: opts.limit ?? 50,
    })

    let processed = 0
    let failed = 0
    for (const delivery of deliveries) {
      try {
        await this.processDelivery(delivery.id)
        processed += 1
      } catch (error) {
        failed += 1
        const message = error instanceof Error ? error.message : String(error)
        await db.domainEventDelivery.update({
          where: { id: delivery.id },
          data: {
            attempts: { increment: 1 },
            lastError: message.slice(0, 10_000),
          },
        })
      }
    }
    return { selected: deliveries.length, processed, failed }
  }

  async drain(opts: { maxAttempts?: number } = {}) {
    let processed = 0
    let failed = 0
    for (;;) {
      const result = await this.runBatch({ limit: 100, maxAttempts: opts.maxAttempts })
      processed += result.processed
      failed += result.failed
      if (result.selected === 0 || result.processed === 0) return { processed, failed }
    }
  }

  async replayFailures(scope: { entityType?: string; entityIds?: string[] } = {}) {
    return db.domainEventDelivery.updateMany({
      where: {
        consumer: CONSUMER,
        ...(scope.entityType || scope.entityIds?.length
          ? {
              event: {
                ...(scope.entityType ? { entityType: scope.entityType } : {}),
                ...(scope.entityIds?.length ? { entityId: { in: scope.entityIds } } : {}),
              },
            }
          : {}),
      },
      data: { processedAt: null, attempts: 0, lastError: null },
    })
  }

  async rebuildPosts(entityIds?: string[]) {
    return this.rebuild({ entityType: 'Post', entityIds })
  }

  async rebuild(scope: { entityType: string; entityIds?: string[] }) {
    await db.$transaction(async (tx) => {
      await tx.riverItem.deleteMany({
        where: {
          sourceEntityType: scope.entityType,
          ...(scope.entityIds?.length ? { sourceEntityId: { in: scope.entityIds } } : {}),
        },
      })
      await tx.domainEventDelivery.updateMany({
        where: {
          consumer: CONSUMER,
          event: {
            entityType: scope.entityType,
            ...(scope.entityIds?.length ? { entityId: { in: scope.entityIds } } : {}),
          },
        },
        data: { processedAt: null, attempts: 0, lastError: null },
      })
    })
    return this.drain()
  }

  startPolling(intervalMs = 1_000) {
    const tick = async () => {
      if (this.running) return
      this.running = true
      try {
        await this.runBatch()
      } finally {
        this.running = false
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), intervalMs)
    timer.unref()
    return () => clearInterval(timer)
  }

  private async processDelivery(deliveryId: string) {
    await db.$transaction(async (tx) => {
      const delivery = await tx.domainEventDelivery.findUnique({
        where: { id: deliveryId },
        include: { event: true },
      })
      if (!delivery || delivery.processedAt) return

      // Serializes projection of one aggregate even if several worker
      // processes claim adjacent deliveries concurrently.
      const aggregateKey = `${delivery.event.entityType}:${delivery.event.entityId}`
      await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', aggregateKey)

      if (delivery.event.entityType === 'Post') {
        await this.projectPost(tx, delivery.event)
      } else if (isGenericRiverPayload(delivery.event.payloadJson)) {
        await this.projectGeneric(tx, delivery.event)
      }

      await tx.domainEventDelivery.update({
        where: { id: delivery.id },
        data: {
          processedAt: new Date(),
          attempts: { increment: 1 },
          lastError: null,
        },
      })
    })
  }

  private async projectPost(tx: any, event: any) {
    if (!isPostPayload(event.payloadJson)) {
      throw new Error(`Invalid post event payload for ${event.id}`)
    }
    const payload = event.payloadJson
    if (payload.format === 'PAGE') {
      await tx.riverItem.deleteMany({ where: { sourceEntityType: 'Post', sourceEntityId: event.entityId } })
      return
    }
    const existing = await tx.riverItem.findUnique({
      where: { dedupeKey: `post:${event.entityId}` },
      select: { sourceEntityVersion: true },
    })

    // Event IDs are unique in the outbox and producingEventId is unique in
    // RiverItem; aggregate version is the stronger ordering guard.
    if (existing && existing.sourceEntityVersion >= event.entityVersion) return

    const visible =
      !payload.deletedAt &&
      payload.moderationState !== 'REMOVED' &&
      payload.moderationState !== 'UNDER_REVIEW' &&
      PROJECTABLE_VISIBILITIES.has(payload.visibility)

    const item = await tx.riverItem.upsert({
      where: { dedupeKey: `post:${event.entityId}` },
      create: {
        sourceEntityType: 'Post',
        sourceEntityId: event.entityId,
        sourceEntityVersion: event.entityVersion,
        creatorType: payload.creatorType ?? 'CAMPAIGN',
        creatorCampaignId: payload.campaignId ?? null,
        publishedAt: new Date(payload.sortAt ?? payload.publishedAt),
        visibility: payload.visibility,
        renderKind: renderKind(payload.format),
        renderPayloadJson: {
          postFormat: payload.format,
          creatorDisplayName: payload.creatorDisplayName,
          creatorAvatarUrl: payload.creatorAvatarUrl,
          title: payload.title ?? payload.excerpt,
          excerpt: payload.excerpt,
          categoryId: payload.categoryId,
          categoryName: payload.categoryName,
          tags: payload.tags ?? [],
          thumbnailUrl: payload.thumbnailUrl,
          mediaThumbnailUrl: payload.thumbnailUrl,
          mediaUrl: payload.mediaUrl,
          mediaKind: payload.mediaKind,
        },
        moderationState: visible ? payload.moderationState : 'REMOVED',
        dedupeKey: `post:${event.entityId}`,
        producingEventId: event.id,
        projectionVersion: 1,
      },
      update: {
        sourceEntityVersion: event.entityVersion,
        ...(payload.sortAt ? { publishedAt: new Date(payload.sortAt) } : {}),
        creatorCampaignId: payload.campaignId ?? null,
        visibility: payload.visibility,
        renderKind: renderKind(payload.format),
        renderPayloadJson: {
          postFormat: payload.format,
          creatorDisplayName: payload.creatorDisplayName,
          creatorAvatarUrl: payload.creatorAvatarUrl,
          title: payload.title ?? payload.excerpt,
          excerpt: payload.excerpt,
          categoryId: payload.categoryId,
          categoryName: payload.categoryName,
          tags: payload.tags ?? [],
          thumbnailUrl: payload.thumbnailUrl,
          mediaThumbnailUrl: payload.thumbnailUrl,
          mediaUrl: payload.mediaUrl,
          mediaKind: payload.mediaKind,
        },
        moderationState: visible ? payload.moderationState : 'REMOVED',
        producingEventId: event.id,
        projectionVersion: 1,
      },
    })

    await tx.riverItemTopic.deleteMany({ where: { riverItemId: item.id } })
    const topicIds = [...new Set(payload.topicIds ?? [])]
    if (visible && topicIds.length) {
      await tx.riverItemTopic.createMany({
        data: topicIds.map((topicId) => ({ riverItemId: item.id, topicId })),
        skipDuplicates: true,
      })
    }
  }

  private async projectGeneric(tx: any, event: any) {
    const payload = (event.payloadJson as GenericRiverPayload).river
    const existing = await tx.riverItem.findUnique({
      where: { dedupeKey: payload.dedupeKey },
      select: { sourceEntityVersion: true },
    })
    if (existing && existing.sourceEntityVersion >= event.entityVersion) return

    const visible = !payload.suppressed && PROJECTABLE_VISIBILITIES.has(payload.visibility)
    const renderPayload = payload.renderPayload as Record<string, unknown>
    const standardizedLifecycle = renderPayload.schemaVersion === 1
      && typeof renderPayload.lifecycleState === 'string'
    if (standardizedLifecycle) {
      await tx.riverItem.deleteMany({
        where: {
          sourceEntityType: payload.sourceEntityType,
          sourceEntityId: event.entityId,
          dedupeKey: { not: payload.dedupeKey },
        },
      })
    }
    const item = await tx.riverItem.upsert({
      where: { dedupeKey: payload.dedupeKey },
      create: {
        sourceEntityType: payload.sourceEntityType,
        sourceEntityId: event.entityId,
        sourceEntityVersion: event.entityVersion,
        creatorType: payload.creatorType,
        creatorCampaignId: payload.creatorCampaignId ?? null,
        partyId: payload.partyId ?? null,
        publishedAt: new Date(payload.publishedAt),
        visibility: payload.visibility,
        renderKind: payload.renderKind,
        renderPayloadJson: payload.renderPayload,
        moderationState: visible ? 'CLEAN' : 'REMOVED',
        dedupeKey: payload.dedupeKey,
        producingEventId: event.id,
      },
      update: {
        sourceEntityVersion: event.entityVersion,
        creatorCampaignId: payload.creatorCampaignId ?? null,
        partyId: payload.partyId ?? null,
        visibility: payload.visibility,
        renderKind: payload.renderKind,
        renderPayloadJson: payload.renderPayload,
        moderationState: visible ? 'CLEAN' : 'REMOVED',
        producingEventId: event.id,
      },
    })
    await tx.riverItemTopic.deleteMany({ where: { riverItemId: item.id } })
    const topicIds = [...new Set(payload.topicIds ?? [])]
    if (visible && topicIds.length) {
      await tx.riverItemTopic.createMany({
        data: topicIds.map((topicId) => ({ riverItemId: item.id, topicId })),
        skipDuplicates: true,
      })
    }
  }
}
