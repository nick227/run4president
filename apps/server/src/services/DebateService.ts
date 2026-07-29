import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { appendRiverDomainEvent, buildLifecycleRiverSnapshot, type RiverLifecycleState } from './DomainEventService'
import { NotificationService } from './NotificationService'
import { EventEmitter } from 'events'

const notifications = new NotificationService()

export const debateEvents = new EventEmitter()
debateEvents.setMaxListeners(0)

export const debatePresence = new Map<string, Set<string>>()
const reactionBuffers = new Map<string, Map<string, number>>()
const reactionIntervals = new Map<string, NodeJS.Timeout>()

export function bufferReaction(debateId: string, kind: string) {
  let buffer = reactionBuffers.get(debateId)
  if (!buffer) {
    buffer = new Map()
    reactionBuffers.set(debateId, buffer)
  }
  buffer.set(kind, (buffer.get(kind) ?? 0) + 1)

  if (!reactionIntervals.has(debateId)) {
    const interval = setInterval(() => {
      const buf = reactionBuffers.get(debateId)
      if (buf && buf.size > 0) {
        const data: Record<string, number> = {}
        for (const [k, v] of buf.entries()) {
          data[k] = v
        }
        buf.clear()
        debateEvents.emit(`status:${debateId}`, { type: 'reactions', data })
      } else {
        const timer = reactionIntervals.get(debateId)
        if (timer) clearInterval(timer)
        reactionIntervals.delete(debateId)
      }
    }, 1000)
    reactionIntervals.set(debateId, interval)
  }
}

export const DEBATE_INCLUDE = {
  topic: { select: { id: true, name: true, slug: true } },
  participants: {
    include: {
      campaign: { select: { id: true, publicName: true, ownerId: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
}

function debateLifecycleState(status: string): RiverLifecycleState {
  if (status === 'SCHEDULED') return 'UPCOMING'
  if (status === 'LIVE') return 'ACTIVE'
  if (status === 'INTERRUPTED') return 'PAUSED'
  if (status === 'CANCELED') return 'CANCELED'
  return 'PAST'
}

export async function appendDebateRiverEvent(tx: any, debate: any, eventType: string) {
  const lifecycleState = debateLifecycleState(debate.status)
  const participants = debate.participants
    .filter((participant: any) => participant.status !== 'REMOVED')
    .map((participant: any) => ({
      campaignId: participant.campaignId,
      publicName: participant.campaign?.publicName ?? 'Unknown',
      status: participant.status,
    }))
  const names = participants.map((participant: any) => participant.publicName).join(' vs ')
  const subject = names || (debate.format === 'ONE_ON_ONE' ? 'One-on-one debate' : 'Group debate')
  const title = lifecycleState === 'UPCOMING'
    ? `${subject} — scheduled`
    : lifecycleState === 'ACTIVE'
      ? `${subject} — live now`
      : lifecycleState === 'PAUSED'
        ? `${subject} — paused`
        : lifecycleState === 'CANCELED'
          ? `${subject} — canceled`
          : `${subject} — concluded`

  let outcome = null
  if (debate.status === 'COMPLETED') {
    const votes = await tx.debateAudienceVote.findMany({ where: { debateId: debate.id } })
    const total = votes.length
    const counts: Record<string, number> = {}
    for (const p of debate.participants) {
      counts[p.campaignId] = 0
    }
    for (const v of votes) {
      const currentVal = counts[v.campaignId]
      if (currentVal !== undefined) {
        counts[v.campaignId] = currentVal + 1
      }
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
    const first = sorted[0]
    if (first && first[1] > 0) {
      const winnerCampaignId = first[0]
      const winnerName = debate.participants.find((p: any) => p.campaignId === winnerCampaignId)?.campaign?.publicName || 'Unknown'
      outcome = {
        winnerCampaignId,
        winnerName,
        votes: first[1],
        totalVotes: total,
      }
    }
  }

  await appendRiverDomainEvent(tx, {
    eventType,
    entityType: 'Debate',
    entityId: debate.id,
    entityVersion: debate.version,
    river: buildLifecycleRiverSnapshot({
      sourceEntityType: 'Debate',
      sourceEntityId: debate.id,
      lifecycleState,
      publishedAt: debate.createdAt,
      sortAt: lifecycleState === 'ACTIVE'
        ? debate.startedAt
        : lifecycleState === 'PAST' || lifecycleState === 'CANCELED'
          ? debate.endedAt
          : lifecycleState === 'UPCOMING'
            ? debate.createdAt
            : null,
      visibility: debate.visibility === 'AUTHENTICATED' ? 'AUTHENTICATED' : 'PUBLIC',
      title,
      excerpt: debate.topic?.name ? `Topic: ${debate.topic.name}` : null,
      startsAt: debate.startAt,
      endedAt: debate.endedAt,
      topicIds: debate.topicId ? [debate.topicId] : [],
      suppressed:
        debate.moderationState !== 'CLEAN'
        || (debate.visibility !== 'PUBLIC' && debate.visibility !== 'AUTHENTICATED'),
      payload: {
        creatorDisplayName: lifecycleState === 'ACTIVE'
          ? 'Live debate'
          : lifecycleState === 'UPCOMING'
            ? 'Upcoming debate'
            : 'Debate',
        debateStatus: debate.status,
        format: debate.format,
        topicId: debate.topicId,
        topicName: debate.topic?.name ?? null,
        participantCount: participants.length,
        participants,
        outcome,
      },
    }),
  })
}

export async function enqueueDebateRebuildSnapshots(entityIds?: string[]) {
  const debates = await db.debate.findMany({
    where: entityIds?.length ? { id: { in: entityIds } } : undefined,
    select: { id: true },
  })
  for (const debate of debates) {
    await db.$transaction(async (tx) => {
      const current = await tx.debate.findUniqueOrThrow({
        where: { id: debate.id },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, current, 'DebateRebuildSnapshot')
    })
  }
}


const CHALLENGE_INCLUDE = {
  invitees: true,
  debate: { select: { id: true } },
} as const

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
    debateId: c.debate?.id ?? null,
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
    startedAt: d.startedAt,
    endedAt: d.endedAt,
    lockAt: d.lockAt,
    status: d.status,
    visibility: d.visibility,
    moderationState: d.moderationState,
    currentRound: d.currentRound,
    roundEndsAt: d.roundEndsAt,
    activeSpeakerId: d.activeSpeakerId,
    version: d.version,
    participants: (d.participants ?? []).map((p: any) => ({
      campaignId: p.campaignId,
      status: p.status,
      publicName: p.campaign?.publicName,
      ownerId: p.campaign?.ownerId,
      isMuted: p.isMuted,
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
    body: m.status === 'REMOVED' ? 'This message has been removed by a moderator' : m.body,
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
      include: CHALLENGE_INCLUDE,
    })

    const hasMore = challenges.length > limit
    const items = hasMore ? challenges.slice(0, limit) : challenges
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toChallenge), meta: { hasMore, nextCursor } }
  }

  async createChallenge(
    initiatorCampaignId: string,
    actorUserId: string,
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
        include: CHALLENGE_INCLUDE,
      })
      if (existing) return toChallenge(existing)
    }

    const inviteeIds = [...new Set(input.inviteeCampaignIds)].filter((id) => id !== initiatorCampaignId)
    if (inviteeIds.length === 0) {
      throw { statusCode: 400, message: 'inviteeCampaignIds must name at least one campaign other than your own' }
    }

    const found = await db.campaign.findMany({
      where: { id: { in: inviteeIds } },
      select: { id: true, ownerId: true, publicName: true },
    })
    if (found.length !== inviteeIds.length) {
      throw { statusCode: 400, message: 'One or more invitee campaigns do not exist' }
    }

    const initiator = await db.campaign.findUniqueOrThrow({
      where: { id: initiatorCampaignId },
      select: { publicName: true },
    })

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
      include: CHALLENGE_INCLUDE,
    })

    await notifications.notifyMany(
      found.map((c) => ({
        userId: c.ownerId,
        type: 'DEBATE_CHALLENGE' as const,
        dedupeKey: `debate_challenge:${challenge.id}`,
        title: `Debate challenge from ${initiator.publicName}`,
        body: 'You have been invited to a debate. Accept or decline.',
        href: `/challenges/${challenge.id}`,
        actorId: actorUserId,
        actorDisplayName: initiator.publicName,
        subjectType: 'DebateChallenge',
        subjectId: challenge.id,
      })),
    )

    return toChallenge(challenge)
  }

  async getChallenge(challengeId: string) {
    const challenge = await db.debateChallenge.findUnique({ where: { id: challengeId }, include: CHALLENGE_INCLUDE })
    if (!challenge) throw { statusCode: 404, message: 'Debate challenge not found' }
    return toChallenge(challenge)
  }

  async respondToChallenge(
    challengeId: string,
    respondingCampaignId: string,
    actorUserId: string,
    input: { action: 'ACCEPT' | 'DECLINE' | 'COUNTER'; counterProposedAt?: string },
  ) {
    const challenge = await db.debateChallenge.findUnique({ where: { id: challengeId }, include: CHALLENGE_INCLUDE })
    if (!challenge) throw { statusCode: 404, message: 'Debate challenge not found' }

    // SENT and COUNTERED are both open for further responses (COUNTER used
    // to leave status COUNTERED which blocked ACCEPT/DECLINE — dead end).
    const isOpen = challenge.status === 'SENT' || challenge.status === 'COUNTERED'
    if (!isOpen) throw { statusCode: 409, message: 'This challenge is no longer open' }

    const isInitiator = challenge.initiatorCampaignId === respondingCampaignId
    const invitee = challenge.invitees.find((i) => i.campaignId === respondingCampaignId)
    if (!isInitiator && !invitee) throw { statusCode: 403, message: 'Not a party to this challenge' }

    if (input.action === 'COUNTER') {
      if (!isInitiator && !invitee) throw { statusCode: 403, message: 'Not a party to this challenge' }
      if (!input.counterProposedAt) throw { statusCode: 400, message: 'counterProposedAt is required when action is COUNTER' }
      // Countering reopens negotiation under revised terms — every invitee
      // (including ones who already responded) needs to weigh in again.
      // Status stays COUNTERED but respond still accepts it as open (above).
      const updated = await db.$transaction(async (tx) => {
        await tx.debateChallengeInvitee.updateMany({ where: { challengeId }, data: { status: 'INVITED' } })
        return tx.debateChallenge.update({
          where: { id: challengeId },
          data: { status: 'COUNTERED', proposedAt: new Date(input.counterProposedAt!), version: { increment: 1 } },
          include: CHALLENGE_INCLUDE,
        })
      })
      return toChallenge(updated)
    }

    // ACCEPT / DECLINE — invitee ownership is authoritative; UI hiding is not.
    if (!invitee) throw { statusCode: 403, message: 'Only an invitee may accept or decline' }
    if (invitee.status !== 'INVITED') throw { statusCode: 409, message: 'You have already responded to this challenge' }

    const responderCampaign = await db.campaign.findUniqueOrThrow({
      where: { id: respondingCampaignId },
      select: { publicName: true },
    })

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
          include: CHALLENGE_INCLUDE,
        })
      })

      const initiator = await db.campaign.findUniqueOrThrow({
        where: { id: challenge.initiatorCampaignId },
        select: { ownerId: true },
      })
      await notifications.notify({
        userId: initiator.ownerId,
        type: 'DEBATE_CHALLENGE',
        dedupeKey: `debate_challenge_declined:${challenge.id}:${respondingCampaignId}`,
        title: `${responderCampaign.publicName} declined your debate challenge`,
        body: 'Your debate invitation was declined.',
        href: `/challenges/${challenge.id}`,
        actorId: actorUserId,
        actorDisplayName: responderCampaign.publicName,
        subjectType: 'DebateChallenge',
        subjectId: challenge.id,
      })

      return toChallenge(updated)
    }

    // ACCEPT
    const { updated, convertedDebateId } = await db.$transaction(async (tx) => {
      await tx.debateChallengeInvitee.update({ where: { id: invitee.id }, data: { status: 'ACCEPTED' } })
      const invitees = await tx.debateChallengeInvitee.findMany({ where: { challengeId } })
      const allAccepted = invitees.every((i) => i.status === 'ACCEPTED')

      if (!allAccepted) {
        const partial = await tx.debateChallenge.update({
          where: { id: challengeId },
          data: { version: { increment: 1 } },
          include: CHALLENGE_INCLUDE,
        })
        return { updated: partial, convertedDebateId: null as string | null }
      }

      // Every invitee is in — convert into a scheduled Debate, reusing the
      // same MessageChannel infrastructure Conversations use (see
      // messaging.prisma / MessagingService) so the live session's chat,
      // sequencing and read-position tracking are the same code path.
      const channel = await tx.messageChannel.create({ data: { type: 'DEBATE' } })
      const participantCampaignIds = [challenge.initiatorCampaignId, ...invitees.map((i) => i.campaignId)]
      const debate = await tx.debate.create({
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

      const scheduledDebate = await tx.debate.findUniqueOrThrow({
        where: { id: debate.id },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, scheduledDebate, 'DebateScheduled')

      const converted = await tx.debateChallenge.update({
        where: { id: challengeId },
        data: { status: 'CONVERTED', version: { increment: 1 } },
        include: CHALLENGE_INCLUDE,
      })
      return { updated: converted, convertedDebateId: debate.id }
    })

    if (convertedDebateId) {
      const participantCampaigns = await db.campaign.findMany({
        where: {
          id: {
            in: [
              challenge.initiatorCampaignId,
              ...challenge.invitees.map((i) => i.campaignId),
            ],
          },
        },
        select: { ownerId: true },
      })
      await notifications.notifyMany(
        participantCampaigns.map((c) => ({
          userId: c.ownerId,
          type: 'DEBATE_CHALLENGE' as const,
          dedupeKey: `debate_ready:${convertedDebateId}`,
          title: 'Debate scheduled',
          body: 'All parties accepted. Open the debate to start when ready.',
          href: `/debates/${convertedDebateId}`,
          actorId: actorUserId,
          actorDisplayName: responderCampaign.publicName,
          subjectType: 'Debate',
          subjectId: convertedDebateId,
        })),
      )
    }

    return toChallenge(updated)
  }

  // --- Debates ---

  async listDebates(opts: { cursor?: string; limit?: number; campaignId?: string; status?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const debates = await db.debate.findMany({
      where: {
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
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
      include: DEBATE_INCLUDE,
    })

    const hasMore = debates.length > limit
    const items = hasMore ? debates.slice(0, limit) : debates
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toDebate), meta: { hasMore, nextCursor } }
  }

  async getDebate(debateId: string) {
    const debate = await db.debate.findUnique({
      where: { id: debateId, visibility: 'PUBLIC', moderationState: 'CLEAN' },
      include: DEBATE_INCLUDE,
    })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    return toDebate(debate)
  }

  private async _requireConfirmedParticipant(debateId: string, campaignId: string | null | undefined) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, include: { participants: true } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    if (debate.moderationState !== 'CLEAN') throw { statusCode: 403, message: 'Debate is unavailable' }
    if (!campaignId || !debate.participants.some((p) => p.campaignId === campaignId && p.status === 'CONFIRMED')) {
      throw { statusCode: 403, message: 'Only a confirmed participant may do this' }
    }
    return debate
  }

  async startDebate(debateId: string, campaignId: string | null | undefined, actorUserId?: string) {
    const before = await this._requireConfirmedParticipant(debateId, campaignId)
    if (before.status !== 'SCHEDULED') {
      throw { statusCode: 409, message: 'Only a scheduled debate can be started' }
    }

    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: 'SCHEDULED' },
        data: { status: 'LIVE', startedAt: new Date(), version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a scheduled debate can be started' }
      const debate = await tx.debate.findUniqueOrThrow({
        where: { id: debateId },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, debate, 'DebateStarted')
    })

    const starter = campaignId
      ? await db.campaign.findUnique({ where: { id: campaignId }, select: { publicName: true, ownerId: true } })
      : null
    const others = before.participants.filter(
      (p) => p.status === 'CONFIRMED' && p.campaignId !== campaignId,
    )
    if (others.length > 0) {
      const otherCampaigns = await db.campaign.findMany({
        where: { id: { in: others.map((p) => p.campaignId) } },
        select: { ownerId: true },
      })
      await notifications.notifyMany(
        otherCampaigns.map((c) => ({
          userId: c.ownerId,
          type: 'DEBATE_STARTING' as const,
          dedupeKey: `debate_starting:${debateId}`,
          title: 'Debate is live',
          body: starter ? `${starter.publicName} started the debate.` : 'The debate has started.',
          href: `/debates/${debateId}`,
          actorId: actorUserId ?? starter?.ownerId ?? null,
          actorDisplayName: starter?.publicName ?? null,
          subjectType: 'Debate',
          subjectId: debateId,
        })),
      )
    }

    debateEvents.emit(`status:${debateId}`, { status: 'LIVE' })
    return this.getDebate(debateId)
  }

  async pauseDebate(debateId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can pause a debate' }
    }
    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: 'LIVE' },
        data: { status: 'INTERRUPTED', version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a live debate can be paused' }

      const debate = await tx.debate.findUniqueOrThrow({
        where: { id: debateId },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, debate, 'DebatePaused')
    })
    debateEvents.emit(`status:${debateId}`, { status: 'INTERRUPTED' })
    return this.getDebate(debateId)
  }

  async completeDebate(debateId: string, campaignId: string | null | undefined, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      await this._requireConfirmedParticipant(debateId, campaignId)
    }
    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: { in: ['LIVE', 'INTERRUPTED'] } },
        data: { status: 'COMPLETED', endedAt: new Date(), version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a live or interrupted debate can be completed' }
      const debate = await tx.debate.findUniqueOrThrow({
        where: { id: debateId },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, debate, 'DebateCompleted')
    })
    debateEvents.emit(`status:${debateId}`, { status: 'COMPLETED' })
    return this.getDebate(debateId)
  }

  async getTranscript(debateId: string, opts: { cursor?: string; limit?: number }) {
    const debate = await db.debate.findUnique({
      where: { id: debateId, visibility: 'PUBLIC', moderationState: 'CLEAN' },
      select: { channelId: true },
    })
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

  async sendMessage(
    debateId: string,
    userId: string,
    campaignId: string | null | undefined,
    input: { body: string; clientId?: string },
  ) {
    const debate = await this._requireConfirmedParticipant(debateId, campaignId)
    if (debate.status !== 'LIVE') {
      throw { statusCode: 409, message: 'Only an active debate can accept messages' }
    }
    const participant = debate.participants.find((p) => p.campaignId === campaignId)
    if (participant?.isMuted) {
      throw { statusCode: 403, message: 'You are muted in this debate' }
    }
    if (!debate.channelId) {
      throw { statusCode: 409, message: 'Debate has no initialized message channel' }
    }
    if (input.body.length > 2000) {
      throw { statusCode: 400, message: 'Message length exceeds maximum of 2000 characters' }
    }

    if (input.clientId) {
      const existing = await db.message.findUnique({
        where: {
          channelId_senderId_clientId: {
            channelId: debate.channelId,
            senderId: userId,
            clientId: input.clientId,
          },
        },
      })
      if (existing) return toMessage(existing)
    }

    const threeSecondsAgo = new Date(Date.now() - 3000)
    const message = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `DebateMessage:${debate.channelId}`,
      )

      if (input.clientId) {
        const existing = await tx.message.findUnique({
          where: {
            channelId_senderId_clientId: {
              channelId: debate.channelId!,
              senderId: userId,
              clientId: input.clientId,
            },
          },
        })
        if (existing) return existing
      }

      const recent = await tx.message.findFirst({
        where: {
          channelId: debate.channelId!,
          senderId: userId,
          createdAt: { gte: threeSecondsAgo },
        },
      })
      if (recent) {
        throw { statusCode: 429, message: 'Rate limit exceeded. Please wait 3 seconds.' }
      }

      const channel = await tx.messageChannel.update({
        where: { id: debate.channelId! },
        data: { nextSequence: { increment: 1 } },
      })
      const sequence = channel.nextSequence - 1n

      return tx.message.create({
        data: {
          channelId: debate.channelId!,
          sequence,
          senderId: userId,
          clientId: input.clientId,
          body: input.body,
        },
      })
    })

    const serialized = toMessage(message)
    debateEvents.emit(`message:${debateId}`, serialized)
    return serialized
  }

  async removeMessage(debateId: string, messageId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can remove a message' }
    }
    const message = await db.message.findUnique({ where: { id: messageId } })
    if (!message) throw { statusCode: 404, message: 'Message not found' }

    const debate = await db.debate.findUnique({ where: { id: debateId } })
    if (!debate || debate.channelId !== message.channelId) {
      throw { statusCode: 404, message: 'Message not found in this debate' }
    }

    const updated = await db.message.update({
      where: { id: messageId },
      data: { status: 'REMOVED' },
    })

    const serialized = toMessage(updated)
    debateEvents.emit(`message:${debateId}`, serialized)
    return serialized
  }

  async muteParticipant(debateId: string, campaignId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can mute a participant' }
    }
    await db.debateParticipant.update({
      where: { debateId_campaignId: { debateId, campaignId } },
      data: { isMuted: true },
    })

    debateEvents.emit(`status:${debateId}`, { type: 'mute', campaignId })
    return this.getDebate(debateId)
  }

  async unmuteParticipant(debateId: string, campaignId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can unmute a participant' }
    }
    await db.debateParticipant.update({
      where: { debateId_campaignId: { debateId, campaignId } },
      data: { isMuted: false },
    })

    debateEvents.emit(`status:${debateId}`, { type: 'unmute', campaignId })
    return this.getDebate(debateId)
  }

  async removeParticipant(debateId: string, campaignId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can remove a participant' }
    }
    await db.$transaction(async (tx) => {
      await tx.debateParticipant.update({
        where: { debateId_campaignId: { debateId, campaignId } },
        data: { status: 'REMOVED' },
      })
      const debate = await tx.debate.update({
        where: { id: debateId },
        data: { version: { increment: 1 } },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(tx, debate, 'DebateParticipantsUpdated')
    })

    debateEvents.emit(`status:${debateId}`, { type: 'remove', campaignId })
    return this.getDebate(debateId)
  }

  async advanceRound(debateId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can advance the round' }
    }
    const updated = await db.debate.update({
      where: { id: debateId },
      data: { currentRound: { increment: 1 }, activeSpeakerId: null, roundEndsAt: null, version: { increment: 1 } },
      include: DEBATE_INCLUDE,
    })
    const serialized = toDebate(updated)
    debateEvents.emit(`status:${debateId}`, { type: 'timer', currentRound: serialized.currentRound, roundEndsAt: null, activeSpeakerId: null })
    return serialized
  }

  async startTimer(debateId: string, duration: number, activeSpeakerId: string | null | undefined, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can start a timer' }
    }
    const roundEndsAt = new Date(Date.now() + duration * 1000)
    const updated = await db.debate.update({
      where: { id: debateId },
      data: { roundEndsAt, activeSpeakerId: activeSpeakerId || null, version: { increment: 1 } },
      include: DEBATE_INCLUDE,
    })
    const serialized = toDebate(updated)
    debateEvents.emit(`status:${debateId}`, {
      type: 'timer',
      currentRound: serialized.currentRound,
      roundEndsAt: roundEndsAt.toISOString(),
      activeSpeakerId: activeSpeakerId || null,
    })
    return serialized
  }

  async castVote(debateId: string, voterId: string, campaignId: string) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, include: { participants: true } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    if (!['LIVE', 'INTERRUPTED', 'COMPLETED'].includes(debate.status)) {
      throw { statusCode: 409, message: 'Cannot vote at this stage' }
    }
    const isPart = debate.participants.some((p) => p.campaignId === campaignId && p.status === 'CONFIRMED')
    if (!isPart) throw { statusCode: 400, message: 'Candidate is not a participant in this debate' }

    await db.debateAudienceVote.upsert({
      where: { debateId_voterId: { debateId, voterId } },
      create: { debateId, voterId, campaignId },
      update: { campaignId },
    })
    return { status: 'ok' }
  }

  async getResults(debateId: string) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, include: { participants: true } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }

    const votes = await db.debateAudienceVote.findMany({ where: { debateId } })
    const total = votes.length

    const counts: Record<string, number> = {}
    for (const p of debate.participants) {
      if (p.status === 'CONFIRMED') {
        counts[p.campaignId] = 0
      }
    }
    for (const v of votes) {
      const currentVal = counts[v.campaignId]
      if (currentVal !== undefined) {
        counts[v.campaignId] = currentVal + 1
      }
    }

    return {
      data: Object.entries(counts).map(([campaignId, count]) => ({
        campaignId,
        votes: count,
        percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
      })),
    }
  }

  async getDebateReports(debateId: string, role: string) {
    if (role !== 'ADMIN' && role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only a moderator can retrieve reports' }
    }
    const debate = await db.debate.findUnique({ where: { id: debateId } })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }

    const messages = await db.message.findMany({ where: { channelId: debate.channelId || '' }, select: { id: true } })
    const msgIds = messages.map((m) => m.id)
    const reports = await db.report.findMany({
      where: {
        subjectType: 'Message',
        subjectId: { in: msgIds },
        status: 'OPEN',
      },
      orderBy: { createdAt: 'desc' },
    })
    return { data: reports }
  }
}
