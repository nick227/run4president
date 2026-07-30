import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

// Reads only the RiverItem projection table — never joins source entities.
// Populated by RiverWorker from DomainEventOutbox (in-process poller).
export class RiverService {
  async getPage(opts: { cursor?: string; limit?: number; topicId?: string; partyId?: string; creatorCampaignId?: string; renderKind?: string; sourceEntityType?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const items = await db.riverItem.findMany({
      where: {
        // UNDER_REVIEW is intentionally hidden just like REMOVED. FLAGGED
        // remains visible until a moderator makes a restrictive decision.
        moderationState: { in: ['CLEAN', 'FLAGGED'] },
        // V1 has no party-membership or moderator-role checks wired into
        // this read path yet — restrict to the two visibility scopes we
        // can currently verify (PUBLIC, AUTHENTICATED) rather than risk
        // leaking PARTY_MEMBERS/MODERATORS/ADMINISTRATORS content.
        visibility: { in: ['PUBLIC', 'AUTHENTICATED'] },
        ...(opts.partyId ? { partyId: opts.partyId } : {}),
        ...(opts.creatorCampaignId ? { creatorCampaignId: opts.creatorCampaignId } : {}),
        ...(opts.renderKind ? { renderKind: opts.renderKind } : {}),
        ...(opts.sourceEntityType ? { sourceEntityType: opts.sourceEntityType } : {}),
        ...(opts.topicId ? { topics: { some: { topicId: opts.topicId } } } : {}),
        ...(cursor
          ? {
              OR: [
                { publishedAt: { lt: new Date(cursor.createdAt) } },
                { publishedAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })

    const hasMore = items.length > limit
    const page = hasMore ? items.slice(0, limit) : items
    const last = page[page.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.publishedAt.toISOString(), id: last.id }) : null

    return {
      data: page.map((item) => ({
        id: item.id,
        sourceEntityType: item.sourceEntityType,
        sourceEntityId: item.sourceEntityId,
        creatorType: item.creatorType,
        creatorCampaignId: item.creatorCampaignId,
        partyId: item.partyId,
        publishedAt: item.publishedAt,
        visibility: item.visibility,
        resolvedScore: item.resolvedScore,
        renderKind: item.renderKind,
        renderPayload: item.renderPayloadJson,
        moderationState: item.moderationState,
      })),
      meta: { hasMore, nextCursor },
    }
  }
}
