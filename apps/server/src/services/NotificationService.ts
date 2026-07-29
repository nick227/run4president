import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

function toNotification(n: any) {
  return {
    id: n.id,
    type: n.type,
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
