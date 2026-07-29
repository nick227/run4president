import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

function toComment(comment: any) {
  return {
    id: comment.id,
    subjectType: comment.subjectType,
    subjectId: comment.subjectId,
    authorId: comment.authorId,
    parentId: comment.parentId,
    body: comment.body,
    status: comment.status,
    createdAt: comment.createdAt,
  }
}

async function requireVisiblePost(subjectType: string, subjectId: string) {
  if (subjectType !== 'POST') return
  const exists = await db.post.count({
    where: { id: subjectId, format: { not: 'PAGE' }, deletedAt: null, moderationState: { not: 'REMOVED' } },
  })
  if (!exists) throw { statusCode: 404, message: 'Post not found' }
}

export class SocialService {
  async listComments(opts: { subjectType: string; subjectId: string; cursor?: string; limit?: number }) {
    await requireVisiblePost(opts.subjectType, opts.subjectId)
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const rows = await db.comment.findMany({
      where: {
        subjectType: opts.subjectType as any,
        subjectId: opts.subjectId,
        deletedAt: null,
        status: 'VISIBLE',
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })
    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const last = page[page.length - 1]
    return {
      data: page.map(toComment),
      meta: {
        hasMore,
        nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null,
      },
    }
  }

  async createComment(authorId: string, input: { subjectType: string; subjectId: string; parentId?: string; body: string }) {
    const body = input.body.trim()
    if (!body) throw { statusCode: 400, message: 'Comment body is required' }
    await requireVisiblePost(input.subjectType, input.subjectId)
    if (input.parentId) {
      const parent = await db.comment.findFirst({
        where: {
          id: input.parentId,
          subjectType: input.subjectType as any,
          subjectId: input.subjectId,
          deletedAt: null,
        },
      })
      if (!parent) throw { statusCode: 400, message: 'Reply parent does not belong to this subject' }
    }
    return toComment(await db.comment.create({
      data: {
        subjectType: input.subjectType as any,
        subjectId: input.subjectId,
        authorId,
        parentId: input.parentId,
        body,
      },
    }))
  }

  async deleteComment(commentId: string, actor: { id: string; role: string }) {
    const comment = await db.comment.findUnique({ where: { id: commentId } })
    if (!comment || comment.deletedAt) throw { statusCode: 404, message: 'Comment not found' }
    if (comment.authorId !== actor.id && actor.role !== 'ADMIN' && actor.role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Not the comment owner' }
    }
    await db.comment.update({ where: { id: commentId }, data: { deletedAt: new Date(), status: 'REMOVED' } })
    return {}
  }

  async listReactions(subjectType: string, subjectId: string) {
    await requireVisiblePost(subjectType, subjectId)
    const rows = await db.response.findMany({
      where: { subjectType, subjectId },
      orderBy: { createdAt: 'asc' },
    })
    return { data: rows }
  }

  async createReaction(authorId: string, input: { subjectType: string; subjectId: string; kind: string }) {
    await requireVisiblePost(input.subjectType, input.subjectId)
    const kind = input.kind.trim().toUpperCase()
    if (!kind || kind.length > 40) throw { statusCode: 400, message: 'Invalid reaction' }
    const reaction = await db.response.upsert({
      where: {
        subjectType_subjectId_authorId_kind: {
          subjectType: input.subjectType,
          subjectId: input.subjectId,
          authorId,
          kind,
        },
      },
      create: { subjectType: input.subjectType, subjectId: input.subjectId, authorId, kind },
      update: {},
    })
    return reaction
  }

  async deleteReaction(reactionId: string, authorId: string) {
    const reaction = await db.response.findUnique({ where: { id: reactionId } })
    if (!reaction) return {}
    if (reaction.authorId !== authorId) throw { statusCode: 403, message: 'Not the reaction owner' }
    await db.response.delete({ where: { id: reactionId } })
    return {}
  }
}
