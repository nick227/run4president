import { db, RIVER_RENDER_KIND } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { appendRiverDomainEvent } from './DomainEventService'

// Domain invariants documented in packages/db/prisma/schema/party.prisma but
// not expressible in Prisma/Postgres DDL yet (no partial unique index —
// this project uses `db push`, not migrations, so there's no migration file
// to hand-edit): enforced here in the command layer instead.
//   - At most one ACTIVE PartyMembership per (partyId, userId).
//   - leaderCampaignId, when set, must belong to a Campaign whose
//     currentPartyId equals this Party's id.

function toParty(p: any) {
  return {
    id: p.id,
    name: p.name,
    handle: p.handle,
    platformStatement: p.platformStatement,
    leaderCampaignId: p.leaderCampaignId,
    status: p.status,
    version: p.version,
    createdAt: p.createdAt,
  }
}

function toMembership(m: any) {
  return {
    id: m.id,
    partyId: m.partyId,
    userId: m.userId,
    role: m.role,
    status: m.status,
    joinedAt: m.joinedAt,
    leftAt: m.leftAt,
  }
}

export class PartyService {
  async list(opts: { cursor?: string; limit?: number; q?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const parties = await db.party.findMany({
      where: {
        ...(opts.q ? { name: { contains: opts.q, mode: 'insensitive' } } : {}),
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

    const hasMore = parties.length > limit
    const items = hasMore ? parties.slice(0, limit) : parties
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toParty), meta: { hasMore, nextCursor } }
  }

  async get(partyId: string) {
    const party = await db.party.findUnique({ where: { id: partyId } })
    if (!party) throw { statusCode: 404, message: 'Party not found' }
    return toParty(party)
  }

  async create(userId: string, input: { name: string; handle: string; platformStatement?: string }) {
    const party = await db.$transaction(async (tx) => {
      const created = await tx.party.create({
        data: { name: input.name, handle: input.handle, platformStatement: input.platformStatement },
      })
      await tx.partyMembership.create({
        data: { partyId: created.id, userId, role: 'LEADER', status: 'ACTIVE' },
      })
      await appendRiverDomainEvent(tx, {
        eventType: 'PartyCreated',
        entityType: 'Party',
        entityId: created.id,
        entityVersion: created.version,
        river: {
          dedupeKey: `party:${created.id}:created`,
          sourceEntityType: 'Party',
          creatorType: 'SYSTEM',
          partyId: created.id,
          publishedAt: created.createdAt.toISOString(),
          visibility: 'PUBLIC',
          renderKind: RIVER_RENDER_KIND.partyCreated,
          renderPayload: {
            creatorDisplayName: created.name,
            partyName: created.name,
            title: `${created.name} was formed`,
            excerpt: created.platformStatement,
          },
        },
      })
      return created
    })
    return toParty(party)
  }

  async update(
    partyId: string,
    userId: string,
    input: { version: number; name?: string; platformStatement?: string; leaderCampaignId?: string | null },
  ) {
    await this._assertLeaderOrModerator(partyId, userId)

    if (input.leaderCampaignId) {
      const candidate = await db.campaign.findUnique({
        where: { id: input.leaderCampaignId },
        select: { currentPartyId: true },
      })
      if (!candidate || candidate.currentPartyId !== partyId) {
        throw { statusCode: 409, message: 'leaderCampaignId must be a campaign currently affiliated with this party' }
      }
    }

    const { version, ...fields } = input
    const result = await db.party.updateMany({
      where: { id: partyId, version },
      data: { ...fields, version: { increment: 1 } },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Party was modified by another request — refetch and retry' }

    return this.get(partyId)
  }

  async listMemberships(partyId: string, opts: { cursor?: string; limit?: number; status?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const memberships = await db.partyMembership.findMany({
      where: {
        partyId,
        ...(opts.status ? { status: opts.status as any } : {}),
        ...(cursor
          ? {
              OR: [
                { joinedAt: { lt: new Date(cursor.createdAt) } },
                { joinedAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ joinedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })

    const hasMore = memberships.length > limit
    const items = hasMore ? memberships.slice(0, limit) : memberships
    const last = items[items.length - 1]
    const nextCursor =
      hasMore && last ? encodeCursor({ createdAt: last.joinedAt.toISOString(), id: last.id }) : null

    return { data: items.map(toMembership), meta: { hasMore, nextCursor } }
  }

  async join(partyId: string, userId: string) {
    const party = await db.party.findUnique({ where: { id: partyId }, select: { status: true } })
    if (!party) throw { statusCode: 404, message: 'Party not found' }
    if (party.status !== 'ACTIVE') throw { statusCode: 409, message: 'Party is not accepting new members' }

    return db.$transaction(async (tx) => {
      const existingActive = await tx.partyMembership.findFirst({
        where: { partyId, userId, status: 'ACTIVE' },
      })
      if (existingActive) throw { statusCode: 409, message: 'Already an active member of this party' }

      const membership = await tx.partyMembership.create({
        data: { partyId, userId, role: 'MEMBER', status: 'ACTIVE' },
      })
      return toMembership(membership)
    })
  }

  async leave(partyId: string, userId: string) {
    const result = await db.partyMembership.updateMany({
      where: { partyId, userId, status: 'ACTIVE' },
      data: { status: 'LEFT', leftAt: new Date() },
    })
    if (result.count === 0) throw { statusCode: 404, message: 'No active membership found' }
    return { data: {} }
  }

  async updateMembership(
    partyId: string,
    targetUserId: string,
    actingUserId: string,
    input: { role?: 'MEMBER' | 'MODERATOR' | 'LEADER'; status?: 'ACTIVE' | 'REMOVED' },
  ) {
    if (targetUserId === actingUserId) {
      throw { statusCode: 403, message: 'Use leaveParty to change your own membership' }
    }
    await this._assertLeaderOrModerator(partyId, actingUserId)

    const target = await db.partyMembership.findFirst({ where: { partyId, userId: targetUserId, status: 'ACTIVE' } })
    if (!target) throw { statusCode: 404, message: 'Active membership not found for this user' }

    const membership = await db.partyMembership.update({
      where: { id: target.id },
      data: {
        ...(input.role ? { role: input.role } : {}),
        ...(input.status ? { status: input.status, leftAt: input.status === 'REMOVED' ? new Date() : undefined } : {}),
      },
    })
    return toMembership(membership)
  }

  private async _assertLeaderOrModerator(partyId: string, userId: string) {
    const membership = await db.partyMembership.findFirst({
      where: { partyId, userId, status: 'ACTIVE', role: { in: ['LEADER', 'MODERATOR'] } },
    })
    if (!membership) throw { statusCode: 403, message: 'Only a party leader or moderator can do this' }
  }
}
