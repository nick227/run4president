import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

// Shared infrastructure: Debate sessions (a later phase) reuse this same
// channel/sequence/participant model — a MessageChannel is generic
// (ChannelType.CONVERSATION | DEBATE), Message.sequence is monotonic per
// channel, and ConversationParticipant's lastReadSequence/unreadCount
// pattern is what a debate transcript's read-position tracking will reuse
// too. Get the sequencing and delivery correctness right here first.

function directKeyFor(userIds: string[]) {
  return [...userIds].sort().join(':')
}

function serializeMessage(m: any) {
  return {
    id: m.id,
    channelId: m.channelId,
    sequence: m.sequence.toString(),
    senderId: m.senderId,
    clientId: m.clientId,
    body: m.body,
    attachmentMediaId: m.attachmentMediaId,
    attachmentMediaUrl: m.attachmentMedia?.url ?? null,
    attachmentMediaKind: m.attachmentMedia?.kind ?? null,
    attachmentMediaFilename: m.attachmentMedia?.originalFilename ?? null,
    attachmentMediaContentType: m.attachmentMedia?.contentType ?? null,
    attachmentMediaSizeBytes: m.attachmentMedia?.sizeBytes ?? null,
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

async function serializeConversation(c: any, callerId: string) {
  const participants = c.participants ?? (await db.conversationParticipant.findMany({ where: { conversationId: c.id } }))
  const mine = participants.find((p: any) => p.userId === callerId)
  return {
    id: c.id,
    isGroup: c.isGroup,
    participants: participants.map((p: any) => ({ userId: p.userId, requestState: p.requestState })),
    unreadCount: mine?.unreadCount ?? 0,
    createdAt: c.createdAt,
  }
}

const VISIBLE_IN_INBOX = ['INVITER', 'INVITED', 'ACCEPTED', 'BLOCKED'] as const

export class MessagingService {
  async list(userId: string, opts: { cursor?: string; limit?: number }) {
    const limit = normalizeLimit(opts.limit)

    // "Most recent activity first" — Conversation.updatedAt is touched on
    // every sendMessage, so this doubles as recency ordering without a
    // separate denormalized lastMessageAt column.
    const memberships = await db.conversationParticipant.findMany({
      where: { userId, requestState: { in: VISIBLE_IN_INBOX as any } },
      select: { conversationId: true },
    })
    const conversationIds = memberships.map((m) => m.conversationId)
    const cursor = decodeCursor(opts.cursor)

    const conversations = await db.conversation.findMany({
      where: {
        id: { in: conversationIds },
        ...(cursor
          ? {
              OR: [
                { updatedAt: { lt: new Date(cursor.createdAt) } },
                { updatedAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: { participants: true },
    })

    const hasMore = conversations.length > limit
    const items = hasMore ? conversations.slice(0, limit) : conversations
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.updatedAt.toISOString(), id: last.id }) : null

    return {
      data: await Promise.all(items.map((c) => serializeConversation(c, userId))),
      meta: { hasMore, nextCursor },
    }
  }

  async create(userId: string, input: { participantUserIds: string[] }) {
    const otherIds = [...new Set(input.participantUserIds)].filter((id) => id !== userId)
    if (otherIds.length === 0) throw { statusCode: 400, message: 'participantUserIds must include at least one other user' }

    const isGroup = otherIds.length > 1
    const directKey = isGroup ? null : directKeyFor([userId, otherIds[0]!])

    if (directKey) {
      const existing = await db.conversation.findUnique({ where: { directKey }, include: { participants: true } })
      if (existing) return serializeConversation(existing, userId)
    }

    const conversation = await db.$transaction(async (tx) => {
      const channel = await tx.messageChannel.create({ data: { type: 'CONVERSATION' } })
      const created = await tx.conversation.create({
        data: { channelId: channel.id, isGroup, directKey },
      })
      // Creator is auto-accepted (INVITER, not a pending state); other
      // participants are auto-accepted too — there's no separate
      // invite-response endpoint in this API surface yet (no
      // "acceptConversation"/"declineConversation" operation exists), so
      // leaving them at INVITED would be a dead-end state nothing could
      // ever transition out of. BLOCKED remains reachable via
      // blockConversation.
      await tx.conversationParticipant.create({ data: { conversationId: created.id, userId, requestState: 'INVITER' } })
      await tx.conversationParticipant.createMany({
        data: otherIds.map((id) => ({ conversationId: created.id, userId: id, requestState: 'ACCEPTED' as const })),
      })
      return tx.conversation.findUniqueOrThrow({ where: { id: created.id }, include: { participants: true } })
    })

    return serializeConversation(conversation, userId)
  }

  async get(conversationId: string, userId: string) {
    const conversation = await db.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true },
    })
    if (!conversation) throw { statusCode: 404, message: 'Conversation not found' }
    if (!conversation.participants.some((p) => p.userId === userId)) {
      throw { statusCode: 403, message: 'Not a participant in this conversation' }
    }
    return serializeConversation(conversation, userId)
  }

  private async _requireParticipant(conversationId: string) {
    const conversation = await db.conversation.findUnique({ where: { id: conversationId } })
    if (!conversation) throw { statusCode: 404, message: 'Conversation not found' }
    return conversation
  }

  async listMessages(conversationId: string, userId: string, opts: { cursor?: string; limit?: number }) {
    const conversation = await this._requireParticipant(conversationId)
    const participant = await db.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    })
    if (!participant) throw { statusCode: 403, message: 'Not a participant in this conversation' }

    const limit = normalizeLimit(opts.limit)
    // Cursor is the raw channel sequence, not the generic base64 {createdAt,
    // id} cursor used elsewhere — the spec's own description for this
    // endpoint is explicit: "reconnect requests messages after the last
    // confirmed sequence." Ascending order (oldest-after-cursor first)
    // matches that reconnect semantics, unlike River/Campaigns' newest-first
    // feed pagination.
    const afterSequence = opts.cursor ? BigInt(opts.cursor) : 0n

    const messages = await db.message.findMany({
      where: { channelId: conversation.channelId, sequence: { gt: afterSequence } },
      orderBy: { sequence: 'asc' },
      take: limit + 1,
      include: MESSAGE_ATTACHMENT_INCLUDE,
    })

    const hasMore = messages.length > limit
    const items = hasMore ? messages.slice(0, limit) : messages
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? last.sequence.toString() : null

    return { data: items.map(serializeMessage), meta: { hasMore, nextCursor } }
  }

  async sendMessage(
    conversationId: string,
    userId: string,
    input: { body: string; clientId?: string; attachmentMediaId?: string },
  ) {
    const conversation = await this._requireParticipant(conversationId)
    const participants = await db.conversationParticipant.findMany({ where: { conversationId } })
    const sender = participants.find((p) => p.userId === userId)
    if (!sender) throw { statusCode: 403, message: 'Not a participant in this conversation' }
    if (participants.some((p) => p.requestState === 'BLOCKED')) {
      throw { statusCode: 403, message: 'This conversation is blocked' }
    }
    if (!input.body.trim() && !input.attachmentMediaId) {
      throw { statusCode: 400, message: 'A message or attachment is required' }
    }

    if (input.clientId) {
      const existing = await db.message.findUnique({
        where: { channelId_senderId_clientId: { channelId: conversation.channelId, senderId: userId, clientId: input.clientId } },
        include: MESSAGE_ATTACHMENT_INCLUDE,
      })
      if (existing) return serializeMessage(existing)
    }

    const message = await db.$transaction(async (tx) => {
      // A plain UPDATE ... RETURNING on a single row is serialized by
      // Postgres row-level locking — concurrent senders each block on this
      // row and get a strictly increasing, gap-free sequence, the same
      // correctness bar VotingService's advisory lock proves for votes.
      const channel = await tx.messageChannel.update({
        where: { id: conversation.channelId },
        data: { nextSequence: { increment: 1 } },
      })
      const sequence = channel.nextSequence - 1n

      const created = await tx.message.create({
        data: {
          channelId: conversation.channelId,
          sequence,
          senderId: userId,
          clientId: input.clientId,
          body: input.body,
          attachmentMediaId: input.attachmentMediaId,
        },
        include: MESSAGE_ATTACHMENT_INCLUDE,
      })

      await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } })

      // Sender already knows about their own message.
      await tx.conversationParticipant.update({
        where: { conversationId_userId: { conversationId, userId } },
        data: { lastReadSequence: sequence },
      })
      await tx.conversationParticipant.updateMany({
        where: { conversationId, userId: { not: userId } },
        data: { unreadCount: { increment: 1 } },
      })

      return created
    })

    return serializeMessage(message)
  }

  async markRead(conversationId: string, userId: string, input: { upToSequence: string }) {
    const conversation = await this._requireParticipant(conversationId)
    const participant = await db.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    })
    if (!participant) throw { statusCode: 403, message: 'Not a participant in this conversation' }

    const upTo = BigInt(input.upToSequence)
    const newLastRead = upTo > participant.lastReadSequence ? upTo : participant.lastReadSequence

    const unreadCount = await db.message.count({
      where: { channelId: conversation.channelId, sequence: { gt: newLastRead } },
    })

    await db.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadSequence: newLastRead, unreadCount },
    })

    return { data: {} }
  }

  async block(conversationId: string, userId: string) {
    const result = await db.conversationParticipant.updateMany({
      where: { conversationId, userId },
      data: { requestState: 'BLOCKED' },
    })
    if (result.count === 0) throw { statusCode: 403, message: 'Not a participant in this conversation' }
    return { data: {} }
  }
}
