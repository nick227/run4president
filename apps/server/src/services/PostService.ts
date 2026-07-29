import { randomUUID } from 'crypto'
import { db } from '@project/db'

const RIVER_CONSUMER = 'RIVER'
const PROJECTABLE_VISIBILITIES = new Set(['PUBLIC', 'AUTHENTICATED'])

export const POST_INCLUDE = {
  campaign: { include: { portraitMedia: true } },
  postMedia: { include: { media: true }, orderBy: { order: 'asc' as const } },
  postTopics: true,
}

function toPost(p: any) {
  return {
    id: p.id,
    authorType: p.authorType,
    campaignId: p.campaignId,
    body: p.body,
    kind: p.kind,
    visibility: p.visibility,
    version: p.version,
    mediaIds: (p.postMedia ?? []).map((m: any) => m.mediaId),
    topicIds: (p.postTopics ?? []).map((t: any) => t.topicId),
    editedAt: p.editedAt,
    moderationState: p.moderationState,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

function eventPayload(post: any) {
  const media = post.postMedia
    ?.map((link: any) => link.media)
    .find((candidate: any) => candidate.status === 'READY' && candidate.moderationState !== 'REMOVED')
  return {
    postId: post.id,
    campaignId: post.campaignId,
    creatorDisplayName: post.campaign?.publicName ?? 'System',
    creatorAvatarUrl: post.campaign?.portraitMedia?.url ?? null,
    body: post.body,
    kind: post.kind,
    visibility: post.visibility,
    moderationState: post.moderationState,
    deletedAt: post.deletedAt?.toISOString() ?? null,
    publishedAt: post.createdAt.toISOString(),
    mediaUrl: media?.url ?? null,
    mediaThumbnailUrl: media?.thumbnailUrl ?? media?.url ?? null,
    mediaKind: media?.kind?.toLowerCase() ?? null,
    topicIds: (post.postTopics ?? []).map((topic: any) => topic.topicId),
  }
}

async function validatePostMedia(tx: any, ownerId: string, postKind: string, mediaIds: string[]) {
  const uniqueIds = [...new Set(mediaIds)]
  if (uniqueIds.length !== mediaIds.length) {
    throw { statusCode: 400, message: 'A media item may only be attached once' }
  }
  if (uniqueIds.length > 4) throw { statusCode: 400, message: 'A post supports at most four media items' }

  const expectedKind =
    postKind === 'IMAGE' ? 'IMAGE' : postKind === 'VIDEO' ? 'VIDEO' : postKind === 'AUDIO' ? 'AUDIO' : null
  if (expectedKind && uniqueIds.length === 0) {
    throw { statusCode: 400, message: `${postKind} posts require durable media` }
  }
  if ((postKind === 'VIDEO' || postKind === 'AUDIO') && uniqueIds.length !== 1) {
    throw { statusCode: 400, message: `${postKind} posts require exactly one media item` }
  }
  if (!expectedKind && uniqueIds.length > 0) {
    throw { statusCode: 400, message: `${postKind} posts cannot attach media` }
  }
  if (!uniqueIds.length) return

  const media = await tx.media.findMany({
    where: {
      id: { in: uniqueIds },
      ownerId,
      status: 'READY',
      moderationState: { in: ['CLEAN', 'FLAGGED'] },
    },
    select: { id: true, kind: true },
  })
  if (media.length !== uniqueIds.length || media.some((item: any) => item.kind !== expectedKind)) {
    throw {
      statusCode: 400,
      message: 'Every media item must be ready, owned by the caller, and match the post kind',
    }
  }
}

export async function appendPostEvent(tx: any, post: any, eventType: string) {
  const now = new Date()
  await tx.domainEventOutbox.create({
    data: {
      eventType,
      eventVersion: 1,
      entityType: 'Post',
      entityId: post.id,
      entityVersion: post.version,
      correlationId: randomUUID(),
      payloadJson: eventPayload(post),
      occurredAt: now,
      // In the current no-broker setup this means all required delivery
      // rows were created durably in the same transaction.
      publishedAt: now,
      deliveries: { create: [{ consumer: RIVER_CONSUMER }] },
    },
  })
}

export class PostService {
  async create(
    userId: string,
    input: {
      campaignId?: string
      body: string
      kind: string
      visibility?: string
      mediaIds?: string[]
      topicIds?: string[]
    },
  ) {
    const body = input.body.trim()
    if (!body) throw { statusCode: 400, message: 'Post body is required' }

    const actor = await db.user.findUnique({
      where: { id: userId },
      select: { campaign: { select: { id: true, status: true } } },
    })
    if (!actor?.campaign) throw { statusCode: 403, message: 'Create a campaign before posting' }
    if (input.campaignId && input.campaignId !== actor.campaign.id) {
      throw { statusCode: 403, message: 'A campaign may only publish its own posts' }
    }
    if (actor.campaign.status !== 'ACTIVE') {
      throw { statusCode: 403, message: 'Only an active campaign may publish posts' }
    }

    const visibility = input.visibility ?? 'PUBLIC'
    if (!PROJECTABLE_VISIBILITIES.has(visibility)) {
      throw { statusCode: 400, message: 'Post visibility is not supported by the River yet' }
    }

    const mediaIds = [...new Set(input.mediaIds ?? [])]
    const topicIds = [...new Set(input.topicIds ?? [])]

    const post = await db.$transaction(async (tx) => {
      await validatePostMedia(tx, userId, input.kind, mediaIds)
      if (topicIds.length) {
        const count = await tx.topic.count({ where: { id: { in: topicIds } } })
        if (count !== topicIds.length) throw { statusCode: 400, message: 'One or more topics do not exist' }
      }

      const created = await tx.post.create({
        data: {
          authorType: 'CAMPAIGN',
          campaignId: actor.campaign!.id,
          body,
          kind: input.kind as any,
          visibility: visibility as any,
          postMedia: { create: mediaIds.map((mediaId, order) => ({ mediaId, order })) },
          postTopics: { create: topicIds.map((topicId) => ({ topicId })) },
        },
        include: POST_INCLUDE,
      })
      await appendPostEvent(tx, created, 'PostCreated')
      return created
    })

    return toPost(post)
  }

  async get(postId: string) {
    const post = await db.post.findFirst({
      where: { id: postId, deletedAt: null, moderationState: { not: 'REMOVED' } },
      include: POST_INCLUDE,
    })
    if (!post) throw { statusCode: 404, message: 'Post not found' }
    return toPost(post)
  }

  async update(
    postId: string,
    userId: string,
    input: { version: number; body?: string; visibility?: string; kind?: string; mediaIds?: string[] },
  ) {
    if (input.body !== undefined && !input.body.trim()) {
      throw { statusCode: 400, message: 'Post body is required' }
    }
    if (input.visibility !== undefined && !PROJECTABLE_VISIBILITIES.has(input.visibility)) {
      throw { statusCode: 400, message: 'Post visibility is not supported by the River yet' }
    }

    const post = await db.$transaction(async (tx) => {
      const current = await tx.post.findUnique({
        where: { id: postId },
        include: {
          campaign: { select: { ownerId: true } },
          postMedia: { orderBy: { order: 'asc' } },
        },
      })
      if (!current || current.deletedAt) throw { statusCode: 404, message: 'Post not found' }
      if (current.campaign?.ownerId !== userId) throw { statusCode: 403, message: 'Not the post owner' }
      const nextKind = input.kind ?? current.kind
      const nextMediaIds = input.mediaIds ?? current.postMedia.map((link) => link.mediaId)
      await validatePostMedia(tx, userId, nextKind, nextMediaIds)

      const changed = await tx.post.updateMany({
        where: { id: postId, version: input.version, deletedAt: null },
        data: {
          ...(input.body !== undefined ? { body: input.body.trim() } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility as any } : {}),
          ...(input.kind !== undefined ? { kind: input.kind as any } : {}),
          editedAt: new Date(),
          version: { increment: 1 },
        },
      })
      if (changed.count === 0) {
        throw { statusCode: 409, message: 'Post was modified by another request — refetch and retry' }
      }
      if (input.mediaIds !== undefined) {
        await tx.postMedia.deleteMany({ where: { postId } })
        if (nextMediaIds.length) {
          await tx.postMedia.createMany({
            data: nextMediaIds.map((mediaId, order) => ({ postId, mediaId, order })),
          })
        }
      }
      const updated = await tx.post.findUniqueOrThrow({ where: { id: postId }, include: POST_INCLUDE })
      await appendPostEvent(tx, updated, 'PostUpdated')
      return updated
    })

    return toPost(post)
  }

  async delete(postId: string, userId: string) {
    await db.$transaction(async (tx) => {
      const current = await tx.post.findUnique({
        where: { id: postId },
        include: { campaign: { select: { ownerId: true } } },
      })
      if (!current || current.deletedAt) throw { statusCode: 404, message: 'Post not found' }
      if (current.campaign?.ownerId !== userId) throw { statusCode: 403, message: 'Not the post owner' }

      await tx.post.update({
        where: { id: postId },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      })
      const deleted = await tx.post.findUniqueOrThrow({ where: { id: postId }, include: POST_INCLUDE })
      await appendPostEvent(tx, deleted, 'PostDeleted')
    })

    return {}
  }
}
