import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

export type NotifyInput = {
  userId: string
  type:
    | 'NEW_FOLLOW'
    | 'NEW_COMMENT'
    | 'NEW_RESPONSE'
    | 'MENTION'
    | 'VOTE_RECEIVED'
    | 'POLL_INVITE'
    | 'DEBATE_CHALLENGE'
    | 'DEBATE_STARTING'
    | 'PARTY_UPDATE'
    | 'MODERATION_NOTICE'
    | 'MESSAGE_RECEIVED'
    | 'SYSTEM'
  dedupeKey: string
  title: string
  body?: string | null
  href?: string | null
  actorId?: string | null
  actorDisplayName?: string | null
  subjectType?: string | null
  subjectId?: string | null
  groupKey?: string | null
}

function displayFields(n: {
  title: string
  body: string | null
  href: string | null
  actorDisplayName: string | null
  payloadJson: unknown
}) {
  // Prefer columns; fall back to legacy payloadJson for any pre-migration rows.
  const payload =
    n.payloadJson && typeof n.payloadJson === 'object' && !Array.isArray(n.payloadJson)
      ? (n.payloadJson as Record<string, unknown>)
      : {}
  return {
    title: n.title || (typeof payload.title === 'string' ? payload.title : 'Notification'),
    body: n.body ?? (typeof payload.body === 'string' ? payload.body : null),
    href: n.href ?? (typeof payload.href === 'string' ? payload.href : null),
    actorDisplayName:
      n.actorDisplayName ?? (typeof payload.actorDisplayName === 'string' ? payload.actorDisplayName : null),
  }
}

function toNotification(n: {
  id: string
  type: string
  dedupeKey: string
  title: string
  body: string | null
  href: string | null
  actorDisplayName: string | null
  actorId: string | null
  subjectType: string | null
  subjectId: string | null
  groupKey: string | null
  isRead: boolean
  readAt: Date | null
  createdAt: Date
  payloadJson: unknown
}) {
  const display = displayFields(n)
  return {
    id: n.id,
    type: n.type,
    dedupeKey: n.dedupeKey,
    title: display.title,
    body: display.body,
    href: display.href,
    actorDisplayName: display.actorDisplayName,
    actorId: n.actorId,
    subjectType: n.subjectType,
    subjectId: n.subjectId,
    groupKey: n.groupKey,
    isRead: n.isRead,
    readAt: n.readAt,
    createdAt: n.createdAt,
  }
}

export class NotificationService {
  /** Idempotent write — unique (userId, dedupeKey) retries are no-ops. */
  async notifyMany(rows: NotifyInput[]) {
    if (rows.length === 0) return
    await db.notification.createMany({
      data: rows.map((r) => ({
        userId: r.userId,
        type: r.type,
        dedupeKey: r.dedupeKey,
        title: r.title,
        body: r.body ?? null,
        href: r.href ?? null,
        actorId: r.actorId ?? null,
        actorDisplayName: r.actorDisplayName ?? null,
        subjectType: r.subjectType ?? null,
        subjectId: r.subjectId ?? null,
        groupKey: r.groupKey ?? null,
      })),
      skipDuplicates: true,
    })
  }

  async notify(row: NotifyInput) {
    await this.notifyMany([row])
  }

  async list(userId: string, opts: { cursor?: string; limit?: number; unreadOnly?: boolean }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const rows = await db.notification.findMany({
      where: {
        userId,
        ...(opts.unreadOnly ? { isRead: false } : {}),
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
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    // "Grouped by groupKey where applicable" — collapse to the newest
    // notification per non-null groupKey within this page. A full
    // cross-page-boundary grouping system (e.g. re-surfacing a group when a
    // new member arrives after its page has already been fetched) is a
    // bigger feature than this V1 commits to; this is the bounded,
    // honest version of "grouped."
    const seenGroupKeys = new Set<string>()
    const grouped = page.filter((n) => {
      if (!n.groupKey) return true
      if (seenGroupKeys.has(n.groupKey)) return false
      seenGroupKeys.add(n.groupKey)
      return true
    })

    return { data: grouped.map(toNotification), meta: { hasMore, nextCursor } }
  }

  async markRead(userId: string, input: { notificationIds?: string[] }) {
    await db.notification.updateMany({
      where: {
        userId,
        isRead: false,
        ...(input.notificationIds ? { id: { in: input.notificationIds } } : {}),
      },
      data: { isRead: true, readAt: new Date() },
    })
    return { data: {} }
  }

  async getUnreadCount(userId: string) {
    const count = await db.notification.count({ where: { userId, isRead: false } })
    return { data: { count } }
  }
}
