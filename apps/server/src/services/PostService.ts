import { randomUUID } from 'crypto'
import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

const RIVER_CONSUMER = 'RIVER'
const PROJECTABLE_VISIBILITIES = new Set(['PUBLIC', 'AUTHENTICATED'])
const BLOG_CATEGORY_GROUP_SLUG = 'blog-categories'
const ADMIN_ONLY_CATEGORY_SLUG = 'blog-announcements'
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const POST_INCLUDE = {
  campaign: { include: { portraitMedia: true } },
  thumbnailMedia: true,
  postMedia: { include: { media: true }, orderBy: { order: 'asc' as const } },
  postTopics: {
    include: { topic: { include: { parent: true } } },
  },
}

type PostInput = {
  campaignId?: string
  format?: 'SHORT' | 'STORY' | 'PAGE'
  title?: string
  slug?: string
  body: string
  visibility?: string
  mediaIds?: string[]
  categoryTopicId?: string
  tagTopicIds?: string[]
  thumbnailMediaId?: string
}

type UpdatePostInput = Partial<Omit<PostInput, 'body'>> & {
  version: number
  body?: string
}

function isCategoryTopic(link: any) {
  return link.topic?.parent?.slug === BLOG_CATEGORY_GROUP_SLUG
}

function toMedia(media: any) {
  return {
    id: media.id,
    kind: media.kind,
    status: media.status,
    url: media.url,
    thumbnailUrl: media.thumbnailUrl,
    contentType: media.contentType,
    durationSeconds: media.durationSeconds,
    width: media.width,
    height: media.height,
    moderationState: media.moderationState,
    createdAt: media.createdAt,
  }
}

export function toPost(p: any) {
  const categoryLink = (p.postTopics ?? []).find(isCategoryTopic)
  const tagLinks = (p.postTopics ?? []).filter((link: any) => !isCategoryTopic(link))
  return {
    id: p.id,
    authorType: p.authorType,
    campaignId: p.campaignId,
    author: {
      campaignId: p.campaignId,
      displayName: p.campaign?.publicName ?? 'Run For President',
      avatarUrl: p.campaign?.portraitMedia?.url ?? null,
    },
    format: p.format,
    title: p.title,
    slug: p.slug,
    body: p.body,
    visibility: p.visibility,
    version: p.version,
    mediaIds: (p.postMedia ?? []).map((m: any) => m.mediaId),
    media: (p.postMedia ?? []).map((m: any) => toMedia(m.media)),
    thumbnailMediaId: p.thumbnailMediaId,
    category: categoryLink?.topic ?? null,
    tags: tagLinks.map((link: any) => link.topic),
    topicIds: (p.postTopics ?? []).map((t: any) => t.topicId),
    editedAt: p.editedAt,
    moderationState: p.moderationState,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

function excerpt(body: string | null | undefined) {
  if (!body) return ''
  const normalized = body.replace(/\s+/g, ' ').trim()
  return normalized.length > 220 ? `${normalized.slice(0, 217)}…` : normalized
}

function eventPayload(post: any) {
  const categoryLink = post.postTopics?.find(isCategoryTopic)
  const tags = (post.postTopics ?? [])
    .filter((link: any) => !isCategoryTopic(link))
    .map((link: any) => ({ id: link.topic.id, slug: link.topic.slug, name: link.topic.name }))
  const previewMedia =
    post.thumbnailMedia ??
    post.postMedia
      ?.map((link: any) => link.media)
      .find((candidate: any) => candidate.status === 'READY' && candidate.moderationState !== 'REMOVED')

  return {
    postId: post.id,
    campaignId: post.campaignId,
    creatorType: post.authorType,
    creatorDisplayName: post.campaign?.publicName ?? 'Run For President',
    creatorAvatarUrl: post.campaign?.portraitMedia?.url ?? null,
    format: post.format,
    title: post.title,
    body: post.body,
    excerpt: excerpt(post.body),
    slug: post.slug,
    visibility: post.visibility,
    moderationState: post.moderationState,
    deletedAt: post.deletedAt?.toISOString() ?? null,
    publishedAt: post.createdAt.toISOString(),
    thumbnailUrl: previewMedia?.thumbnailUrl ?? previewMedia?.url ?? null,
    mediaUrl: previewMedia?.url ?? null,
    mediaKind: previewMedia?.kind?.toLowerCase() ?? null,
    categoryId: categoryLink?.topic.id ?? null,
    categoryName: categoryLink?.topic.name ?? null,
    tags,
    topicIds: (post.postTopics ?? []).map((topic: any) => topic.topicId),
  }
}

async function validateContent(
  tx: any,
  actor: { id: string; role: string },
  input: {
    format: 'SHORT' | 'STORY' | 'PAGE'
    title?: string | null
    slug?: string | null
    mediaIds: string[]
    categoryTopicId?: string | null
    tagTopicIds: string[]
    thumbnailMediaId?: string | null
  },
) {
  const uniqueMediaIds = [...new Set(input.mediaIds)]
  if (uniqueMediaIds.length !== input.mediaIds.length) {
    throw { statusCode: 400, message: 'A media item may only be attached once' }
  }
  if (uniqueMediaIds.length > 8) throw { statusCode: 400, message: 'A post supports at most eight media items' }

  if (uniqueMediaIds.length) {
    const media = await tx.media.findMany({
      where: {
        id: { in: uniqueMediaIds },
        ownerId: actor.id,
        status: 'READY',
        moderationState: { in: ['CLEAN', 'FLAGGED'] },
      },
      select: { id: true, kind: true },
    })
    if (media.length !== uniqueMediaIds.length) {
      throw { statusCode: 400, message: 'Every attachment must be ready, owned by the caller, and available' }
    }
    if (input.thumbnailMediaId) {
      const thumbnail = media.find((item: any) => item.id === input.thumbnailMediaId)
      if (!thumbnail || !['IMAGE', 'VIDEO'].includes(thumbnail.kind)) {
        throw { statusCode: 400, message: 'The thumbnail must be an attached, ready image or video' }
      }
    }
  } else if (input.thumbnailMediaId) {
    throw { statusCode: 400, message: 'The thumbnail must also be attached to the post' }
  }

  const title = input.title?.trim() ?? ''
  const slug = input.slug?.trim() ?? ''
  if (input.format === 'SHORT') {
    if (title) throw { statusCode: 400, message: 'Short posts do not have titles' }
    if (slug) throw { statusCode: 400, message: 'Short posts do not have slugs' }
    if (input.categoryTopicId) throw { statusCode: 400, message: 'Short posts do not have blog categories' }
  } else {
    if (!title) throw { statusCode: 400, message: `${input.format === 'STORY' ? 'Stories' : 'Pages'} require a title` }
    if (title.length > 200) throw { statusCode: 400, message: 'Title must be 200 characters or fewer' }
  }

  if (slug && (!SLUG_PATTERN.test(slug) || slug.length > 100)) {
    throw { statusCode: 400, message: 'Slug must contain lowercase letters, numbers, and single hyphens' }
  }

  if (input.format === 'PAGE') {
    if (actor.role !== 'ADMIN') throw { statusCode: 403, message: 'Only administrators may publish pages' }
    if (!slug) throw { statusCode: 400, message: 'Pages require a slug' }
    if (input.categoryTopicId) throw { statusCode: 400, message: 'Pages do not have blog categories' }
  }

  const topicIds = [...new Set([...(input.categoryTopicId ? [input.categoryTopicId] : []), ...input.tagTopicIds])]
  const topics = topicIds.length
    ? await tx.topic.findMany({
        where: { id: { in: topicIds } },
        include: { parent: true },
      })
    : []
  if (topics.length !== topicIds.length) throw { statusCode: 400, message: 'One or more topics do not exist' }

  const category = input.categoryTopicId
    ? topics.find((topic: any) => topic.id === input.categoryTopicId)
    : null
  if (input.format === 'STORY') {
    if (!category || category.parent?.slug !== BLOG_CATEGORY_GROUP_SLUG) {
      throw { statusCode: 400, message: 'Stories require exactly one protected blog category' }
    }
    if (!input.thumbnailMediaId) throw { statusCode: 400, message: 'Stories require one image or video' }
    if (category.slug === ADMIN_ONLY_CATEGORY_SLUG && actor.role !== 'ADMIN') {
      throw { statusCode: 403, message: 'Only administrators may publish announcements' }
    }
  }

  if (input.tagTopicIds.some((id) => topics.find((topic: any) => topic.id === id)?.parent?.slug === BLOG_CATEGORY_GROUP_SLUG)) {
    throw { statusCode: 400, message: 'A story may have only one blog category; category topics cannot be tags' }
  }

  return topicIds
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
      publishedAt: now,
      deliveries: { create: [{ consumer: RIVER_CONSUMER }] },
    },
  })
}

export class PostService {
  async create(userId: string, input: PostInput) {
    const body = input.body.trim()
    if (!body) throw { statusCode: 400, message: 'Post body is required' }
    const format = input.format ?? 'SHORT'
    if (!['SHORT', 'STORY', 'PAGE'].includes(format)) throw { statusCode: 400, message: 'Unsupported post format' }
    if (body.length > (format === 'SHORT' ? 5_000 : 50_000)) {
      throw { statusCode: 400, message: `${format === 'SHORT' ? 'Short post' : 'Long-form content'} is too long` }
    }

    const actor = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, campaign: { select: { id: true, status: true } } },
    })
    if (!actor) throw { statusCode: 401, message: 'Unauthorized' }

    const isPage = format === 'PAGE'
    if (!isPage && actor.role !== 'ADMIN') {
      if (!actor.campaign) throw { statusCode: 403, message: 'Create a campaign before posting' }
      if (input.campaignId && input.campaignId !== actor.campaign.id) {
        throw { statusCode: 403, message: 'A campaign may only publish its own posts' }
      }
      if (actor.campaign.status !== 'ACTIVE') {
        throw { statusCode: 403, message: 'Only an active campaign may publish posts' }
      }
    }

    const visibility = input.visibility ?? 'PUBLIC'
    if (!PROJECTABLE_VISIBILITIES.has(visibility)) {
      throw { statusCode: 400, message: 'Post visibility is not supported yet' }
    }

    const mediaIds = input.mediaIds ?? []
    const tagTopicIds = input.tagTopicIds ?? []
    const post = await db.$transaction(async (tx) => {
      const topicIds = await validateContent(tx, actor, {
        format,
        title: input.title,
        slug: input.slug,
        mediaIds,
        categoryTopicId: input.categoryTopicId,
        tagTopicIds,
        thumbnailMediaId: input.thumbnailMediaId,
      })

      const campaign =
        !isPage && actor.campaign && (actor.role !== 'ADMIN' || input.campaignId)
          ? actor.campaign
          : null
      const created = await tx.post.create({
        data: {
          authorType: campaign ? 'CAMPAIGN' : 'SYSTEM',
          campaignId: campaign?.id,
          format,
          title: input.title?.trim() || null,
          slug: input.slug?.trim() || null,
          body,
          thumbnailMediaId: input.thumbnailMediaId || null,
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

  async list(opts: { cursor?: string; limit?: number; format?: string; categoryId?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const format = opts.format ?? 'STORY'
    if (!['SHORT', 'STORY'].includes(format)) throw { statusCode: 400, message: 'Public post listing supports SHORT or STORY' }

    const rows = await db.post.findMany({
      where: {
        format: format as any,
        visibility: 'PUBLIC',
        deletedAt: null,
        moderationState: { in: ['CLEAN', 'FLAGGED'] },
        ...(opts.categoryId ? { postTopics: { some: { topicId: opts.categoryId } } } : {}),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      include: POST_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })
    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const last = page[page.length - 1]
    return {
      data: page.map(toPost),
      meta: {
        hasMore,
        nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null,
      },
    }
  }

  async get(postId: string) {
    const post = await db.post.findFirst({
      where: { id: postId, format: { not: 'PAGE' }, deletedAt: null, moderationState: { not: 'REMOVED' } },
      include: POST_INCLUDE,
    })
    if (!post) throw { statusCode: 404, message: 'Post not found' }
    return toPost(post)
  }

  async getPage(slug: string) {
    const post = await db.post.findFirst({
      where: {
        slug,
        format: 'PAGE',
        visibility: 'PUBLIC',
        deletedAt: null,
        moderationState: { in: ['CLEAN', 'FLAGGED'] },
      },
      include: POST_INCLUDE,
    })
    if (!post) throw { statusCode: 404, message: 'Page not found' }
    return toPost(post)
  }

  async update(postId: string, userId: string, input: UpdatePostInput) {
    if (input.body !== undefined && !input.body.trim()) throw { statusCode: 400, message: 'Post body is required' }
    if (input.visibility !== undefined && !PROJECTABLE_VISIBILITIES.has(input.visibility)) {
      throw { statusCode: 400, message: 'Post visibility is not supported yet' }
    }

    const actor = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true } })
    if (!actor) throw { statusCode: 401, message: 'Unauthorized' }

    const post = await db.$transaction(async (tx) => {
      const current = await tx.post.findUnique({ where: { id: postId }, include: POST_INCLUDE })
      if (!current || current.deletedAt) throw { statusCode: 404, message: 'Post not found' }
      const ownsCampaign = current.campaign?.ownerId === userId
      const ownsSystemPost = current.authorType === 'SYSTEM' && actor.role === 'ADMIN'
      if (!ownsCampaign && !ownsSystemPost) throw { statusCode: 403, message: 'Not the post owner' }

      const nextFormat = (input.format ?? current.format) as 'SHORT' | 'STORY' | 'PAGE'
      if (nextFormat !== current.format) throw { statusCode: 400, message: 'Post format cannot be changed after publication' }
      const currentCategory = current.postTopics.find(isCategoryTopic)?.topicId ?? null
      const currentTags = current.postTopics.filter((link: any) => !isCategoryTopic(link)).map((link: any) => link.topicId)
      const nextMediaIds = input.mediaIds ?? current.postMedia.map((link: any) => link.mediaId)
      const nextCategoryId =
        input.categoryTopicId !== undefined ? input.categoryTopicId || null : currentCategory
      const nextTagIds = input.tagTopicIds ?? currentTags
      const nextThumbnailId =
        input.thumbnailMediaId !== undefined ? input.thumbnailMediaId || null : current.thumbnailMediaId

      const topicIds = await validateContent(tx, actor, {
        format: nextFormat,
        title: input.title !== undefined ? input.title : current.title,
        slug: input.slug !== undefined ? input.slug : current.slug,
        mediaIds: nextMediaIds,
        categoryTopicId: nextCategoryId,
        tagTopicIds: nextTagIds,
        thumbnailMediaId: nextThumbnailId,
      })

      const changed = await tx.post.updateMany({
        where: { id: postId, version: input.version, deletedAt: null },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() || null } : {}),
          ...(input.slug !== undefined ? { slug: input.slug.trim() || null } : {}),
          ...(input.body !== undefined ? { body: input.body.trim() } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility as any } : {}),
          ...(input.thumbnailMediaId !== undefined ? { thumbnailMediaId: nextThumbnailId } : {}),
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
          await tx.postMedia.createMany({ data: nextMediaIds.map((mediaId, order) => ({ postId, mediaId, order })) })
        }
      }
      if (input.categoryTopicId !== undefined || input.tagTopicIds !== undefined) {
        await tx.postTopic.deleteMany({ where: { postId } })
        if (topicIds.length) await tx.postTopic.createMany({ data: topicIds.map((topicId) => ({ postId, topicId })) })
      }
      const updated = await tx.post.findUniqueOrThrow({ where: { id: postId }, include: POST_INCLUDE })
      await appendPostEvent(tx, updated, 'PostUpdated')
      return updated
    })
    return toPost(post)
  }

  async delete(postId: string, userId: string) {
    await db.$transaction(async (tx) => {
      const actor = await tx.user.findUnique({ where: { id: userId }, select: { role: true } })
      const current = await tx.post.findUnique({ where: { id: postId }, include: POST_INCLUDE })
      if (!current || current.deletedAt) throw { statusCode: 404, message: 'Post not found' }
      const ownsCampaign = current.campaign?.ownerId === userId
      const ownsSystemPost = current.authorType === 'SYSTEM' && actor?.role === 'ADMIN'
      if (!ownsCampaign && !ownsSystemPost) throw { statusCode: 403, message: 'Not the post owner' }

      await tx.post.update({ where: { id: postId }, data: { deletedAt: new Date(), version: { increment: 1 } } })
      const deleted = await tx.post.findUniqueOrThrow({ where: { id: postId }, include: POST_INCLUDE })
      await appendPostEvent(tx, deleted, 'PostDeleted')
    })
    return {}
  }
}
