import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { appendRiverDomainEvent } from './DomainEventService'

function toChallenge(c: any) {
  return {
    id: c.id,
    initiatorCampaignId: c.initiatorCampaignId,
    topicId: c.topicId,
    format: c.format,
    proposedAt: c.proposedAt,
    expiresAt: c.expiresAt,
    status: c.status,
    version: c.version,
    invitees: (c.invitees ?? []).map((i: any) => ({ campaignId: i.campaignId, status: i.status })),
  }
}

function toDebate(d: any) {
  return {
    id: d.id,
    challengeId: d.challengeId,
    topicId: d.topicId,
    format: d.format,
    minParticipants: d.minParticipants,
    maxParticipants: d.maxParticipants,
    startAt: d.startAt,
    lockAt: d.lockAt,
    status: d.status,
    version: d.version,
    participants: (d.participants ?? []).map((p: any) => ({
      campaignId: p.campaignId,
      status: p.status,
      publicName: p.campaign?.publicName,
    })),
  }
}

function toMessage(m: any) {
  return {
    id: m.id,
    channelId: m.channelId,
    sequence: m.sequence.toString(),
    senderId: m.senderId,
    clientId: m.clientId,
    body: m.body,
    attachmentMediaId: m.attachmentMediaId,
    status: m.status,
    createdAt: m.createdAt,
  }
}

export class DebateService {
  // --- Challenges ---

  async listChallenges(opts: { cursor?: string; limit?: number; campaignId?: string; status?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const challenges = await db.debateChallenge.findMany({
      where: {
        ...(opts.status ? { status: opts.status as any } : {}),
        ...(opts.campaignId
          ? { OR: [{ initiatorCampaignId: opts.campaignId }, { invitees: { some: { campaignId: opts.campaignId } } }] }
          : {}),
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
      include: { invitees: true },
    })

    const hasMore = challenges.length > limit
    const items = hasMore ? challenges.slice(0, limit) : challenges
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toChallenge), meta: { hasMore, nextCursor } }
  }

  async createChallenge(
    initiatorCampaignId: string,
    input: {
      requestId?: string
      topicId?: string
      format?: 'ONE_ON_ONE' | 'GROUP'
      proposedAt?: string
      expiresAt?: string
      inviteeCampaignIds: string[]
    },
  ) {
    if (input.requestId) {
      const existing = await db.debateChallenge.findUnique({
        where: { requestId: input.requestId },
        include: { invitees: true },
      })
      if (existing) return toChallenge(existing)
    }

    const inviteeIds = [...new Set(input.inviteeCampaignIds)].filter((id) => id !== initiatorCampaignId)
    if (inviteeIds.length === 0) {
      throw { statusCode: 400, message: 'inviteeCampaignIds must name at least one campaign other than your own' }
    }

    const challenge = await db.debateChallenge.create({
      data: {
        initiatorCampaignId,
        topicId: input.topicId,
        format: input.format ?? 'ONE_ON_ONE',
        requestId: input.requestId,
        proposedAt: input.proposedAt ? new Date(input.proposedAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        status: 'SENT',
        invitees: { createMany: { data: inviteeIds.map((campaignId) => ({ campaignId })) } },
      },
      include: { invitees: true },
    })
    return toChallenge(challenge)
  }

  async getChallenge(challengeId: string) {
    const challenge = await db.debateChallenge.findUnique({ where: { id: challengeId }, include: { invitees: true } })
    if (!challenge) throw { statusCode: 404, message: 'Debate challenge not found' }
    return toChallenge(challenge)
  }

  async respondToChallenge(
    challengeId: string,
    respondingCampaignId: string,
    input: { action: 'ACCEPT' | 'DECLINE' | 'COUNTER'; counterProposedAt?: string },
  ) {
    const challenge = await db.debateChallenge.findUnique({ where: { id: challengeId }, include: { invitees: true } })
    if (!challenge) throw { statusCode: 404, message: 'Debate challenge not found' }
    if (challenge.status !== 'SENT') throw { statusCode: 409, message: 'This challenge is no longer open' }

    const isInitiator = challenge.initiatorCampaignId === respondingCampaignId
    const invitee = challenge.invitees.find((i) => i.campaignId === respondingCampaignId)
    if (!isInitiator && !invitee) throw { statusCode: 403, message: 'Not a party to this challenge' }

    if (input.action === 'COUNTER') {
      if (!input.counterProposedAt) throw { statusCode: 400, message: 'counterProposedAt is required when action is COUNTER' }
      // Countering reopens negotiation under revised terms — every invitee
      // (including ones who already responded) needs to weigh in again.
      const updated = await db.$transaction(async (tx) => {
        await tx.debateChallengeInvitee.updateMany({ where: { challengeId }, data: { status: 'INVITED' } })
        return tx.debateChallenge.update({
          where: { id: challengeId },
          data: { status: 'COUNTERED', proposedAt: new Date(input.counterProposedAt!), version: { increment: 1 } },
          include: { invitees: true },
        })
      })
      return toChallenge(updated)
    }

    if (!invitee) throw { statusCode: 403, message: 'Only an invitee may accept or decline' }
    if (invitee.status !== 'INVITED') throw { statusCode: 409, message: 'You have already responded to this challenge' }

    if (input.action === 'DECLINE') {
      const updated = await db.$transaction(async (tx) => {
        await tx.debateChallengeInvitee.update({ where: { id: invitee.id }, data: { status: 'DECLINED' } })
        const remaining = await tx.debateChallengeInvitee.findMany({ where: { challengeId } })
        // ONE_ON_ONE has exactly one invitee, so their decline always ends
        // it; GROUP only ends once every invitee has declined — a single
        // decline shouldn't kill a challenge others might still accept.
        const allDeclined = remaining.every((i) => i.status === 'DECLINED')
        return tx.debateChallenge.update({
          where: { id: challengeId },
          data: allDeclined ? { status: 'DECLINED', version: { increment: 1 } } : { version: { increment: 1 } },
          include: { invitees: true },
        })
      })
      return toChallenge(updated)
    }

    // ACCEPT
    const updated = await db.$transaction(async (tx) => {
      await tx.debateChallengeInvitee.update({ where: { id: invitee.id }, data: { status: 'ACCEPTED' } })
      const invitees = await tx.debateChallengeInvitee.findMany({ where: { challengeId } })
      const allAccepted = invitees.every((i) => i.status === 'ACCEPTED')

      if (!allAccepted) {
        return tx.debateChallenge.update({
          where: { id: challengeId },
          data: { version: { increment: 1 } },
          include: { invitees: true },
        })
      }

      // Every invitee is in — convert into a scheduled Debate, reusing the
      // same MessageChannel infrastructure Conversations use (see
      // messaging.prisma / MessagingService) so the live session's chat,
      // sequencing and read-position tracking are the same code path.
      const channel = await tx.messageChannel.create({ data: { type: 'DEBATE' } })
      const participantCampaignIds = [challenge.initiatorCampaignId, ...invitees.map((i) => i.campaignId)]
      await tx.debate.create({
        data: {
          challengeId: challenge.id,
          topicId: challenge.topicId,
          channelId: channel.id,
          format: challenge.format,
          minParticipants: participantCampaignIds.length,
          maxParticipants: participantCampaignIds.length,
          startAt: challenge.proposedAt ?? new Date(),
          status: 'SCHEDULED',
          participants: {
            createMany: { data: participantCampaignIds.map((campaignId) => ({ campaignId, status: 'CONFIRMED' as const, joinedAt: new Date() })) },
          },
        },
      })

      return tx.debateChallenge.update({
        where: { id: challengeId },
        data: { status: 'CONVERTED', version: { increment: 1 } },
        include: { invitees: true },
      })
    })
    return toChallenge(updated)
  }

  // --- Debates ---

  async listDebates(opts: { cursor?: string; limit?: number; campaignId?: string; status?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const debates = await db.debate.findMany({
      where: {
        ...(opts.status ? { status: opts.status as any } : {}),
        ...(opts.campaignId ? { participants: { some: { campaignId: opts.campaignId } } } : {}),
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
      include: { participants: true },
    })

    const hasMore = debates.length > limit
    const items = hasMore ? debates.slice(0, limit) : debates
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toDebate), meta: { hasMore, nextCursor } }
  }

  async getDebate(debateId: string) {
    const debate = await db.debate.findUnique({
      where: { id: debateId },
      include: { participants: { include: { campaign: { select: { publicName: true } } } } },
    })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    return toDebate(debate)
  }

  private async _requireConfirmedParticipant(debateId: string, campaignId: string | null | undefined) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, include: { participants: true } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    if (!campaignId || !debate.participants.some((p) => p.campaignId === campaignId && p.status === 'CONFIRMED')) {
      throw { statusCode: 403, message: 'Only a confirmed participant may do this' }
    }
    return debate
  }

  async startDebate(debateId: string, campaignId: string | null | undefined) {
    await this._requireConfirmedParticipant(debateId, campaignId)
    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: 'SCHEDULED' },
        data: { status: 'LIVE', version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a scheduled debate can be started' }
      const debate = await tx.debate.findUniqueOrThrow({
        where: { id: debateId },
        include: { participants: { include: { campaign: true } } },
      })
      await appendRiverDomainEvent(tx, {
        eventType: 'DebateStarted',
        entityType: 'Debate',
        entityId: debate.id,
        entityVersion: debate.version,
        river: {
          dedupeKey: `debate:${debate.id}:live`,
          sourceEntityType: 'Debate',
          creatorType: 'SYSTEM',
          publishedAt: new Date().toISOString(),
          visibility: 'PUBLIC',
          renderKind: 'debate_live',
          renderPayload: {
            creatorDisplayName: 'Live debate',
            title: 'A debate is now live',
            participants: debate.participants.map((participant) => ({
              campaignId: participant.campaignId,
              publicName: participant.campaign.publicName,
            })),
          },
          topicIds: debate.topicId ? [debate.topicId] : [],
        },
      })
    })
    return this.getDebate(debateId)
  }

  async pauseDebate(debateId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can pause a debate' }
    }
    const result = await db.debate.updateMany({
      where: { id: debateId, status: 'LIVE' },
      data: { status: 'INTERRUPTED', version: { increment: 1 } },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Only a live debate can be paused' }
    return this.getDebate(debateId)
  }

  async completeDebate(debateId: string, campaignId: string | null | undefined, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      await this._requireConfirmedParticipant(debateId, campaignId)
    }
    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: { in: ['LIVE', 'INTERRUPTED'] } },
        data: { status: 'COMPLETED', version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a live or interrupted debate can be completed' }
      const debate = await tx.debate.findUniqueOrThrow({
        where: { id: debateId },
        include: { participants: { include: { campaign: true } } },
      })
      await appendRiverDomainEvent(tx, {
        eventType: 'DebateCompleted',
        entityType: 'Debate',
        entityId: debate.id,
        entityVersion: debate.version,
        river: {
          dedupeKey: `debate:${debate.id}:archive`,
          sourceEntityType: 'Debate',
          creatorType: 'SYSTEM',
          publishedAt: new Date().toISOString(),
          visibility: 'PUBLIC',
          renderKind: 'debate_archived',
          renderPayload: {
            creatorDisplayName: 'Debate archive',
            title: 'A debate has concluded',
            participants: debate.participants.map((participant) => ({
              campaignId: participant.campaignId,
              publicName: participant.campaign.publicName,
            })),
          },
          topicIds: debate.topicId ? [debate.topicId] : [],
        },
      })
    })
    return this.getDebate(debateId)
  }

  async getTranscript(debateId: string, opts: { cursor?: string; limit?: number }) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, select: { channelId: true } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    if (!debate.channelId) return { data: [], meta: { hasMore: false, nextCursor: null } }

    const limit = normalizeLimit(opts.limit)
    // Same "cursor is the raw channel sequence" contract as
    // MessagingService.listMessages — see its comment for why ascending
    // "after sequence N" beats generic reverse-chronological pagination
    // for chat history / reconnect.
    const afterSequence = opts.cursor ? BigInt(opts.cursor) : 0n

    const messages = await db.message.findMany({
      where: { channelId: debate.channelId, sequence: { gt: afterSequence } },
      orderBy: { sequence: 'asc' },
      take: limit + 1,
    })

    const hasMore = messages.length > limit
    const items = hasMore ? messages.slice(0, limit) : messages
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? last.sequence.toString() : null

    return { data: items.map(toMessage), meta: { hasMore, nextCursor } }
  }
}
