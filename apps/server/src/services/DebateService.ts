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

// Every open SSE connection counts as one viewer — participants and
// audience alike (unlike debatePresence above, which only tracks confirmed
// participants for the "online/offline" roster). Per-connection, not
// per-campaign/user: two tabs from the same person are two viewers, same
// as any livestream viewer count.
export const debateViewerCounts = new Map<string, number>()

export function incrementDebateViewers(debateId: string) {
  const next = (debateViewerCounts.get(debateId) ?? 0) + 1
  debateViewerCounts.set(debateId, next)
  debateEvents.emit(`status:${debateId}`, { type: 'viewer_count', count: next })
  return next
}

export function decrementDebateViewers(debateId: string) {
  const next = Math.max(0, (debateViewerCounts.get(debateId) ?? 1) - 1)
  if (next === 0) debateViewerCounts.delete(debateId)
  else debateViewerCounts.set(debateId, next)
  debateEvents.emit(`status:${debateId}`, { type: 'viewer_count', count: next })
  return next
}

// The 1s-batched buffer above is a live-delta stream for animation — it
// self-clears every tick and was never a running total. A viewer who loads
// the page (or reconnects) mid-debate needs the actual cumulative count, so
// every tick also merges its deltas into Debate.reactionCountsJson. Single
// atomic UPDATE (jsonb_each + jsonb_object_agg), fire-and-forget so it never
// blocks the SSE broadcast; only one interval runs per debate at a time so
// there's no concurrent-write race on the same row.
async function persistReactionDeltas(debateId: string, deltas: Record<string, number>) {
  await db.$executeRawUnsafe(
    `UPDATE "Debate" AS d
     SET "reactionCountsJson" = COALESCE(d."reactionCountsJson", '{}'::jsonb) || (
       SELECT jsonb_object_agg(key, COALESCE((d."reactionCountsJson"->>key)::int, 0) + (value::text)::int)
       FROM jsonb_each($2::jsonb) AS deltas(key, value)
     )
     WHERE d.id = $1`,
    debateId,
    JSON.stringify(deltas),
  )
}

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
        persistReactionDeltas(debateId, data).catch((err) => {
          console.error(`Failed to persist reaction counts for debate ${debateId}`, err)
        })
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
  challenge: { select: { initiatorCampaignId: true, status: true } },
  thumbnailMedia: { select: { id: true, url: true } },
  participants: {
    include: {
      campaign: { select: { id: true, publicName: true, ownerId: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
}

// createChallenge converts to a Debate (SCHEDULED or, for an instant
// challenge, straight to LIVE) in the same transaction as challenge
// creation — there is no separate "pending challenge" row, and an instant
// debate is already LIVE the moment it's created, before the invitee has
// even responded (they start at participant status INVITED). So "public"
// can't just mean "status is SCHEDULED/LIVE/COMPLETED" — a still-pending
// invite (any participant still INVITED) must stay visible only to its own
// participants regardless of status.
//
// Declined vs. terminated are NOT the same thing, even though both can
// leave Debate.status at CANCELED: a challenge every invitee declined
// (DebateChallenge.status → 'DECLINED', set only by that all-declined path)
// never became a real debate and must stay hidden; a debate a moderator
// terminated via TERMINATE_EVENT (which only ever touches Debate.status,
// never the challenge) was legitimately public before that and must remain
// visible as a moderation-transparency record (see river-debates.test.ts's
// "projects cancellation" case — this must not regress that).
//
// Used both as a Prisma where-fragment (listDebates) and mirrored at the
// row level in assertDebateReadable (get/transcript/results) and
// appendDebateRiverEvent's `suppressed` — keep all three in sync.
const PUBLICLY_DISCOVERABLE_DEBATE = {
  visibility: 'PUBLIC' as const,
  moderationState: 'CLEAN' as const,
  NOT: { challenge: { status: 'DECLINED' as const } },
  participants: { none: { status: 'INVITED' as const } },
}

function isPubliclyDiscoverableDebate(debate: {
  visibility: string
  moderationState: string
  challenge?: { status: string } | null
  participants: Array<{ status: string }>
}) {
  return debate.visibility === 'PUBLIC'
    && debate.moderationState === 'CLEAN'
    && debate.challenge?.status !== 'DECLINED'
    && !debate.participants.some((p) => p.status === 'INVITED')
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
  const subject = debate.title || names || (debate.format === 'ONE_ON_ONE' ? 'One-on-one debate' : 'Group debate')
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
      // Source create time only — lifecycle refreshes must not reorder the feed.
      publishedAt: debate.createdAt,
      visibility: debate.visibility === 'AUTHENTICATED' ? 'AUTHENTICATED' : 'PUBLIC',
      title,
      excerpt: debate.topic?.name ? `Topic: ${debate.topic.name}` : null,
      startsAt: debate.startAt,
      endedAt: debate.endedAt,
      topicIds: debate.topicId ? [debate.topicId] : [],
      // Same "not actually public yet" rule as assertDebateReadable/
      // listDebates — a debate with any still-INVITED participant, or one
      // every invitee declined (CANCELED), must never surface in River
      // either, regardless of Debate.status. This is the exact leak vector
      // the read-endpoint fix alone didn't close: River projection runs
      // through this function on every lifecycle event, independent of
      // whoever calls GET /debates.
      suppressed:
        debate.moderationState !== 'CLEAN'
        || (debate.visibility !== 'PUBLIC' && debate.visibility !== 'AUTHENTICATED')
        || debate.challenge?.status === 'DECLINED'
        || debate.participants.some((p: any) => p.status === 'INVITED'),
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
    initiatorCampaignId: d.challenge?.initiatorCampaignId ?? null,
    topicId: d.topicId,
    title: d.title,
    description: d.description,
    thumbnailMediaId: d.thumbnailMediaId ?? null,
    thumbnailMediaUrl: d.thumbnailMedia?.url ?? null,
    durationMinutes: d.durationMinutes,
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
    reactionCounts: d.reactionCountsJson ?? {},
    // In-memory, not persisted — same reasoning as reactionCountsJson's own
    // comment doesn't apply here: a viewer count resetting to 0 on server
    // restart is fine (no viewers are connected across a restart anyway),
    // unlike reactions which need to survive individual reconnects.
    viewerCount: debateViewerCounts.get(d.id) ?? 0,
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
    body: m.status === 'REMOVED' ? '' : m.body,
    attachmentMediaId: m.attachmentMediaId,
    attachmentMediaUrl: m.status === 'REMOVED' ? null : m.attachmentMedia?.url ?? null,
    attachmentMediaKind: m.status === 'REMOVED' ? null : m.attachmentMedia?.kind ?? null,
    attachmentMediaFilename: m.status === 'REMOVED' ? null : m.attachmentMedia?.originalFilename ?? null,
    attachmentMediaContentType: m.status === 'REMOVED' ? null : m.attachmentMedia?.contentType ?? null,
    attachmentMediaSizeBytes: m.status === 'REMOVED' ? null : m.attachmentMedia?.sizeBytes ?? null,
    status: m.status,
    createdAt: m.createdAt,
  }
}

const MESSAGE_ATTACHMENT_INCLUDE = {
  attachmentMedia: {
    select: {
      url: true,
      kind: true,
      originalFilename: true,
      contentType: true,
      sizeBytes: true,
    },
  },
}

export class DebateService {
  // --- Challenges ---

  async listChallenges(
    opts: { cursor?: string; limit?: number; campaignId?: string; status?: string },
    viewer?: { campaignId?: string; role?: string },
  ) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const isStaff = viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR'

    // A challenge carries the same "invitation before acceptance" detail as
    // its linked debate (initiator, invitees, proposed time) — default to
    // "my challenges" for a non-staff caller instead of exposing every
    // challenge platform-wide to anyone merely logged in. No frontend
    // consumer calls this without a campaignId today, but the API itself
    // shouldn't rely on that.
    const scopeCampaignId = opts.campaignId ?? (isStaff ? undefined : viewer?.campaignId)
    if (!scopeCampaignId && !isStaff) {
      return { data: [], meta: { hasMore: false, nextCursor: null } }
    }
    const scopeFilter = scopeCampaignId
      ? { OR: [{ initiatorCampaignId: scopeCampaignId }, { invitees: { some: { campaignId: scopeCampaignId } } }] }
      : {}

    const challenges = await db.debateChallenge.findMany({
      where: {
        // scopeFilter and the cursor clause each carry their own top-level
        // OR — see listDebates' identical comment for why these can't be
        // spread into one object.
        AND: [
          scopeFilter,
          ...(cursor
            ? [{
                OR: [
                  { createdAt: { lt: new Date(cursor.createdAt) } },
                  { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
                ],
              }]
            : []),
        ],
        ...(opts.status ? { status: opts.status as any } : {}),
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
      title: string
      description?: string
      thumbnailMediaId?: string
      durationMinutes: number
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

    const title = input.title?.trim()
    if (!title) throw { statusCode: 400, message: 'title is required' }
    const durationMinutes = input.durationMinutes
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 240) {
      throw { statusCode: 400, message: 'durationMinutes must be an integer between 5 and 240' }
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

    if (input.thumbnailMediaId) {
      const thumbnail = await db.media.findUnique({
        where: { id: input.thumbnailMediaId },
        select: { id: true, kind: true, status: true, ownerId: true },
      })
      if (!thumbnail || thumbnail.ownerId !== actorUserId) {
        throw { statusCode: 400, message: 'thumbnailMediaId must be an image you uploaded' }
      }
      if (thumbnail.kind !== 'IMAGE' || thumbnail.status !== 'READY') {
        throw { statusCode: 400, message: 'thumbnailMediaId must be a ready IMAGE' }
      }
    }

    const initiator = await db.campaign.findUniqueOrThrow({
      where: { id: initiatorCampaignId },
      select: { publicName: true, ownerId: true },
    })

    const now = new Date()
    const proposedAt = input.proposedAt ? new Date(input.proposedAt) : now
    // Instant when proposedAt is omitted or not in the future; otherwise SCHEDULED.
    const isInstant = proposedAt.getTime() <= now.getTime()
    const startAt = isInstant ? now : proposedAt
    const lockAt = new Date(startAt.getTime() + durationMinutes * 60_000)
    const debateStatus = isInstant ? 'LIVE' : 'SCHEDULED'
    const format = inviteeIds.length > 1 ? 'GROUP' : (input.format ?? 'ONE_ON_ONE')

    const challenge = await db.$transaction(async (tx) => {
      const created = await tx.debateChallenge.create({
        data: {
          initiatorCampaignId,
          topicId: input.topicId,
          format,
          requestId: input.requestId,
          proposedAt,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          // Debate is created in the same transaction — challenge is already converted.
          status: 'CONVERTED',
          invitees: { createMany: { data: inviteeIds.map((campaignId) => ({ campaignId })) } },
        },
      })

      const channel = await tx.messageChannel.create({ data: { type: 'DEBATE' } })
      const debate = await tx.debate.create({
        data: {
          challengeId: created.id,
          topicId: input.topicId,
          channelId: channel.id,
          title,
          description: input.description?.trim() || null,
          thumbnailMediaId: input.thumbnailMediaId ?? null,
          durationMinutes,
          format,
          minParticipants: inviteeIds.length + 1,
          maxParticipants: inviteeIds.length + 1,
          startAt,
          startedAt: isInstant ? now : null,
          lockAt,
          status: debateStatus,
          participants: {
            createMany: {
              data: [
                { campaignId: initiatorCampaignId, status: 'CONFIRMED' as const, joinedAt: now },
                ...inviteeIds.map((campaignId) => ({
                  campaignId,
                  status: 'INVITED' as const,
                })),
              ],
            },
          },
        },
      })

      const fullDebate = await tx.debate.findUniqueOrThrow({
        where: { id: debate.id },
        include: DEBATE_INCLUDE,
      })
      await appendDebateRiverEvent(
        tx,
        fullDebate,
        isInstant ? 'DebateStarted' : 'DebateScheduled',
      )

      return tx.debateChallenge.findUniqueOrThrow({
        where: { id: created.id },
        include: CHALLENGE_INCLUDE,
      })
    })

    const debateId = challenge.debate!.id
    const lengthLabel = `${durationMinutes} min`
    const whenLabel = isInstant ? 'starting now' : `scheduled for ${startAt.toLocaleString()}`

    // Creator gets a durable inbox row with the debate link immediately.
    await notifications.notify({
      userId: initiator.ownerId,
      type: 'DEBATE_CHALLENGE',
      dedupeKey: `debate_created:${debateId}`,
      title: isInstant ? `Your debate is live: ${title}` : `Your debate is scheduled: ${title}`,
      body: `${lengthLabel} · ${whenLabel}`,
      href: `/debates/${debateId}`,
      actorId: actorUserId,
      actorDisplayName: initiator.publicName,
      subjectType: 'Debate',
      subjectId: debateId,
    })

    await notifications.notifyMany(
      found.map((c) => ({
        userId: c.ownerId,
        type: 'DEBATE_CHALLENGE' as const,
        dedupeKey: `debate_invite:${debateId}`,
        title: `${initiator.publicName} invited you: ${title}`,
        body: `${lengthLabel} · ${whenLabel}. Accept to join.`,
        href: `/debates/${debateId}`,
        actorId: actorUserId,
        actorDisplayName: initiator.publicName,
        subjectType: 'Debate',
        subjectId: debateId,
      })),
    )

    if (isInstant) {
      debateEvents.emit(`status:${debateId}`, { status: 'LIVE' })
    }

    return toChallenge(challenge)
  }

  async getChallenge(challengeId: string, viewer?: { campaignId?: string; role?: string }) {
    const challenge = await db.debateChallenge.findUnique({ where: { id: challengeId }, include: CHALLENGE_INCLUDE })
    if (!challenge) throw { statusCode: 404, message: 'Debate challenge not found' }
    const isStaff = viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR'
    const isParty = Boolean(viewer?.campaignId)
      && (challenge.initiatorCampaignId === viewer!.campaignId
        || challenge.invitees.some((i: any) => i.campaignId === viewer!.campaignId))
    if (!isStaff && !isParty) throw { statusCode: 404, message: 'Debate challenge not found' }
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

    const debateId = challenge.debate?.id
    if (!debateId) throw { statusCode: 409, message: 'This challenge has no linked debate' }

    const debate = await db.debate.findUniqueOrThrow({ where: { id: debateId } })
    if (debate.status === 'CANCELED' || debate.status === 'COMPLETED' || debate.status === 'ARCHIVED') {
      throw { statusCode: 409, message: 'This debate is no longer open for responses' }
    }

    const isInitiator = challenge.initiatorCampaignId === respondingCampaignId
    const invitee = challenge.invitees.find((i) => i.campaignId === respondingCampaignId)
    if (!isInitiator && !invitee) throw { statusCode: 403, message: 'Not a party to this challenge' }

    if (input.action === 'COUNTER') {
      if (!input.counterProposedAt) throw { statusCode: 400, message: 'counterProposedAt is required when action is COUNTER' }
      throw { statusCode: 409, message: 'Countering is not supported after a debate has been created' }
    }

    if (!invitee) throw { statusCode: 403, message: 'Only an invitee may accept or decline' }
    if (invitee.status !== 'INVITED') throw { statusCode: 409, message: 'You have already responded to this challenge' }

    const responderCampaign = await db.campaign.findUniqueOrThrow({
      where: { id: respondingCampaignId },
      select: { publicName: true },
    })
    const initiator = await db.campaign.findUniqueOrThrow({
      where: { id: challenge.initiatorCampaignId },
      select: { ownerId: true },
    })

    if (input.action === 'DECLINE') {
      const updated = await db.$transaction(async (tx) => {
        await tx.debateChallengeInvitee.update({ where: { id: invitee.id }, data: { status: 'DECLINED' } })
        await tx.debateParticipant.updateMany({
          where: { debateId, campaignId: respondingCampaignId },
          data: { status: 'DECLINED' },
        })
        const remaining = await tx.debateChallengeInvitee.findMany({ where: { challengeId } })
        const allDeclined = remaining.every((i) => i.status === 'DECLINED')
        if (allDeclined) {
          await tx.debate.updateMany({
            where: { id: debateId, status: { in: ['SCHEDULED', 'LIVE', 'INTERRUPTED'] } },
            data: { status: 'CANCELED', endedAt: new Date(), version: { increment: 1 } },
          })
          const canceled = await tx.debate.findUniqueOrThrow({ where: { id: debateId }, include: DEBATE_INCLUDE })
          await appendDebateRiverEvent(tx, canceled, 'DebateCanceled')
        }
        return tx.debateChallenge.update({
          where: { id: challengeId },
          data: allDeclined ? { status: 'DECLINED', version: { increment: 1 } } : { version: { increment: 1 } },
          include: CHALLENGE_INCLUDE,
        })
      })

      await notifications.notify({
        userId: initiator.ownerId,
        type: 'DEBATE_CHALLENGE',
        dedupeKey: `debate_declined:${debateId}:${respondingCampaignId}`,
        title: `${responderCampaign.publicName} declined: ${debate.title}`,
        body: 'An invitee declined your debate.',
        href: `/debates/${debateId}`,
        actorId: actorUserId,
        actorDisplayName: responderCampaign.publicName,
        subjectType: 'Debate',
        subjectId: debateId,
      })

      return toChallenge(updated)
    }

    // ACCEPT — confirm the invitee on the already-created Debate.
    const updated = await db.$transaction(async (tx) => {
      await tx.debateChallengeInvitee.update({ where: { id: invitee.id }, data: { status: 'ACCEPTED' } })
      await tx.debateParticipant.updateMany({
        where: { debateId, campaignId: respondingCampaignId, status: 'INVITED' },
        data: { status: 'CONFIRMED', joinedAt: new Date() },
      })
      const invitees = await tx.debateChallengeInvitee.findMany({ where: { challengeId } })
      const allAccepted = invitees.every((i) => i.status === 'ACCEPTED')
      return tx.debateChallenge.update({
        where: { id: challengeId },
        data: {
          status: allAccepted ? 'ACCEPTED' : 'CONVERTED',
          version: { increment: 1 },
        },
        include: CHALLENGE_INCLUDE,
      })
    })

    await notifications.notify({
      userId: initiator.ownerId,
      type: 'DEBATE_CHALLENGE',
      dedupeKey: `debate_accepted:${debateId}:${respondingCampaignId}`,
      title: `${responderCampaign.publicName} joined: ${debate.title}`,
      body: 'An invitee accepted your debate.',
      href: `/debates/${debateId}`,
      actorId: actorUserId,
      actorDisplayName: responderCampaign.publicName,
      subjectType: 'Debate',
      subjectId: debateId,
    })

    return toChallenge(updated)
  }

  // --- Debates ---

  async listDebates(
    opts: { cursor?: string; limit?: number; campaignId?: string; status?: string },
    viewer?: { campaignId?: string; role?: string },
  ) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const isStaff = viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR'

    // opts.campaignId is a pure narrowing filter (e.g. "this candidate's
    // debate history" on their profile, visited by anyone) — it must NOT by
    // itself grant access to a debate that isn't otherwise visible. The
    // bypass is keyed on the actual caller's own campaign (viewer), never on
    // whichever campaignId the query happens to be scoped to.
    const accessFilter = isStaff
      ? {}
      : {
          OR: [
            PUBLICLY_DISCOVERABLE_DEBATE,
            ...(viewer?.campaignId ? [{ participants: { some: { campaignId: viewer.campaignId } } }] : []),
          ],
        }

    const debates = await db.debate.findMany({
      where: {
        // accessFilter and the cursor clause each carry their own top-level
        // OR — spreading both into one object would collide (the second
        // silently wins), so each gets its own slot in an explicit AND
        // instead of being flattened together.
        AND: [
          accessFilter,
          ...(cursor
            ? [{
                OR: [
                  { createdAt: { lt: new Date(cursor.createdAt) } },
                  { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
                ],
              }]
            : []),
        ],
        ...(opts.status ? { status: opts.status as any } : {}),
        ...(opts.campaignId ? { participants: { some: { campaignId: opts.campaignId } } } : {}),
      },
      // When scoping to a campaign (My debates), surface LIVE then SCHEDULED first.
      orderBy: opts.campaignId
        ? [{ status: 'asc' }, { startAt: 'asc' }, { id: 'asc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: DEBATE_INCLUDE,
    })

    // status enum order is SCHEDULED, LIVE, … — not ideal for "running first".
    // Re-sort the page when campaign-scoped: LIVE/INTERRUPTED → SCHEDULED → rest.
    const rank = (s: string) =>
      s === 'LIVE' || s === 'INTERRUPTED' ? 0 : s === 'SCHEDULED' ? 1 : 2
    const ordered = opts.campaignId
      ? [...debates].sort((a, b) => rank(a.status) - rank(b.status) || a.startAt.getTime() - b.startAt.getTime())
      : debates

    const hasMore = ordered.length > limit
    const items = hasMore ? ordered.slice(0, limit) : ordered
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toDebate), meta: { hasMore, nextCursor } }
  }

  async getDebate(debateId: string, viewer?: { campaignId?: string; role?: string }) {
    const debate = await db.debate.findUnique({ where: { id: debateId }, include: DEBATE_INCLUDE })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    this.assertDebateReadable(debate, viewer)
    return toDebate(debate)
  }

  // GET routes for a debate (this, transcript, results) all have
  // security:[] — a guest can call them too — so a debate that isn't
  // publicly discoverable yet must 404 for anyone but its own
  // participants/staff, exactly mirroring PollService's assertReadable for
  // the same "guest-reachable route, owner-only content" shape.
  private assertDebateReadable(
    debate: {
      visibility: string
      moderationState: string
      challenge?: { status: string } | null
      participants: Array<{ campaignId: string; status: string }>
    },
    viewer?: { campaignId?: string; role?: string },
  ) {
    if (viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR') return
    if (isPubliclyDiscoverableDebate(debate)) return
    const isParticipant = Boolean(viewer?.campaignId) && debate.participants.some((p) => p.campaignId === viewer!.campaignId)
    if (!isParticipant) throw { statusCode: 404, message: 'Debate not found' }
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

  async cancelDebate(debateId: string, campaignId: string | null | undefined, actorUserId: string) {
    const debate = await db.debate.findUnique({
      where: { id: debateId },
      include: { ...DEBATE_INCLUDE, challenge: true },
    })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    if (debate.moderationState !== 'CLEAN') throw { statusCode: 403, message: 'Debate is unavailable' }
    if (!['SCHEDULED', 'LIVE', 'INTERRUPTED'].includes(debate.status)) {
      throw { statusCode: 409, message: 'Only a scheduled or live debate can be canceled' }
    }

    const initiatorCampaignId = debate.challenge?.initiatorCampaignId
    if (!campaignId || campaignId !== initiatorCampaignId) {
      throw { statusCode: 403, message: 'Only the debate creator can cancel' }
    }

    await db.$transaction(async (tx) => {
      const result = await tx.debate.updateMany({
        where: { id: debateId, status: { in: ['SCHEDULED', 'LIVE', 'INTERRUPTED'] } },
        data: { status: 'CANCELED', endedAt: new Date(), version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a scheduled or live debate can be canceled' }
      const canceled = await tx.debate.findUniqueOrThrow({ where: { id: debateId }, include: DEBATE_INCLUDE })
      await appendDebateRiverEvent(tx, canceled, 'DebateCanceled')
      if (debate.challengeId) {
        await tx.debateChallenge.update({
          where: { id: debate.challengeId },
          data: { status: 'WITHDRAWN', version: { increment: 1 } },
        })
      }
    })

    const canceler = await db.campaign.findUniqueOrThrow({
      where: { id: campaignId },
      select: { publicName: true },
    })
    const others = debate.participants.filter((p) => p.campaignId !== campaignId && p.status !== 'DECLINED')
    if (others.length > 0) {
      const otherCampaigns = await db.campaign.findMany({
        where: { id: { in: others.map((p) => p.campaignId) } },
        select: { ownerId: true },
      })
      await notifications.notifyMany(
        otherCampaigns.map((c) => ({
          userId: c.ownerId,
          type: 'DEBATE_CHALLENGE' as const,
          dedupeKey: `debate_canceled:${debateId}`,
          title: `Debate canceled: ${debate.title}`,
          body: `${canceler.publicName} canceled the debate.`,
          href: `/debates/${debateId}`,
          actorId: actorUserId,
          actorDisplayName: canceler.publicName,
          subjectType: 'Debate',
          subjectId: debateId,
        })),
      )
    }

    debateEvents.emit(`status:${debateId}`, { status: 'CANCELED' })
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

  async getTranscript(
    debateId: string,
    opts: { cursor?: string; limit?: number },
    viewer?: { campaignId?: string; role?: string },
  ) {
    const debate = await db.debate.findUnique({
      where: { id: debateId },
      select: {
        channelId: true,
        visibility: true,
        moderationState: true,
        challenge: { select: { status: true } },
        participants: { select: { campaignId: true, status: true } },
      },
    })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    this.assertDebateReadable(debate, viewer)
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
      include: MESSAGE_ATTACHMENT_INCLUDE,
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
    input: { body: string; clientId?: string; attachmentMediaId?: string },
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
    if (!input.body.trim() && !input.attachmentMediaId) {
      throw { statusCode: 400, message: 'A message or attachment is required' }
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
        include: MESSAGE_ATTACHMENT_INCLUDE,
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
          include: MESSAGE_ATTACHMENT_INCLUDE,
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
          attachmentMediaId: input.attachmentMediaId,
        },
        include: MESSAGE_ATTACHMENT_INCLUDE,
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

  async getResults(debateId: string, viewer?: { campaignId?: string; role?: string }) {
    const debate = await db.debate.findUnique({
      where: { id: debateId },
      include: { participants: true, challenge: { select: { status: true } } },
    })
    if (!debate) throw { statusCode: 404, message: 'Debate not found' }
    this.assertDebateReadable(debate, viewer)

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
