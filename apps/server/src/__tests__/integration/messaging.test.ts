// Real-database integration test for the Messaging module
// (packages/api-spec/src/paths/conversations.yaml, apps/server/src/services/MessagingService.ts).
// This is deliberately the module tested most rigorously for concurrency:
// per CLAUDE.md/the developer's own sequencing rationale, Debate sessions
// will reuse this exact channel/sequence/read-position infrastructure, so
// a sequencing bug here would resurface in every live debate later.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, testUserId, testOtherUserId } from '../helpers'

const app = buildTestApp()

describe('messaging (real database)', () => {
  it('create-or-get canonical DM -> send/list/read-cursor -> block prevents new messages', async () => {
    // --- creating a DM with the same pair twice returns the same conversation ---
    const createRes1 = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: asAuth(testUserId),
      payload: { participantUserIds: [testOtherUserId] },
    })
    expect(createRes1.statusCode, createRes1.body).toBe(201)
    const conversation = createRes1.json().data
    expect(conversation.isGroup).toBe(false)

    const createRes2 = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: asAuth(testOtherUserId),
      payload: { participantUserIds: [testUserId] },
    })
    expect(createRes2.statusCode, createRes2.body).toBe(201)
    expect(createRes2.json().data.id).toBe(conversation.id)

    const conversationCount = await db.conversation.count({ where: { directKey: { not: null } } })
    expect(conversationCount).toBe(1)

    // --- a non-participant cannot read the conversation ---
    const outsider = await db.user.create({ data: { email: 'msg-outsider@test.local', passwordHash: 'x' } })
    const outsiderGetRes = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation.id}`,
      headers: asAuth(outsider.id),
    })
    expect(outsiderGetRes.statusCode).toBe(403)

    // --- send a message; sequence starts at 1 ---
    const sendRes1 = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Hello there', clientId: 'client-1' },
    })
    expect(sendRes1.statusCode, sendRes1.body).toBe(201)
    expect(sendRes1.json().data.sequence).toBe('1')

    // --- resending the same clientId is idempotent, not a duplicate ---
    const resendRes = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Hello there', clientId: 'client-1' },
    })
    expect(resendRes.statusCode, resendRes.body).toBe(201)
    expect(resendRes.json().data.id).toBe(sendRes1.json().data.id)
    const messageCount = await db.message.count({ where: { channelId: sendRes1.json().data.channelId } })
    expect(messageCount).toBe(1)

    // --- recipient's unread count reflects the one real message ---
    const otherParticipant = await db.conversationParticipant.findFirst({
      where: { conversationId: conversation.id, userId: testOtherUserId },
    })
    expect(otherParticipant?.unreadCount).toBe(1)

    // --- concurrent sends from both participants never collide on sequence ---
    const CONCURRENCY = 6
    const concurrentResponses = await Promise.all(
      Array.from({ length: CONCURRENCY }, (_, i) =>
        app.inject({
          method: 'POST',
          url: `/conversations/${conversation.id}/messages`,
          headers: asAuth(i % 2 === 0 ? testUserId : testOtherUserId),
          payload: { body: `concurrent message ${i}` },
        }),
      ),
    )
    expect(concurrentResponses.every((r) => r.statusCode === 201), JSON.stringify(concurrentResponses.map((r) => [r.statusCode, r.body]))).toBe(true)
    const sequences = concurrentResponses.map((r) => r.json().data.sequence)
    expect(new Set(sequences).size).toBe(CONCURRENCY) // no two messages share a sequence

    const totalMessages = await db.message.count({ where: { channelId: sendRes1.json().data.channelId } })
    expect(totalMessages).toBe(1 + CONCURRENCY)

    // --- listMessages: cursor is the raw sequence, ascending, "after" semantics ---
    const listFromStartRes = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation.id}/messages`,
      headers: asAuth(testUserId),
    })
    expect(listFromStartRes.statusCode, listFromStartRes.body).toBe(200)
    expect(listFromStartRes.json().data).toHaveLength(1 + CONCURRENCY)

    const listAfterRes = await app.inject({
      method: 'GET',
      url: `/conversations/${conversation.id}/messages?cursor=1`,
      headers: asAuth(testUserId),
    })
    expect(listAfterRes.statusCode, listAfterRes.body).toBe(200)
    expect(listAfterRes.json().data).toHaveLength(CONCURRENCY)
    expect(listAfterRes.json().data.every((m: any) => Number(m.sequence) > 1)).toBe(true)

    // --- markConversationRead advances the cursor and recomputes unread count ---
    const markReadRes = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation.id}/read`,
      headers: asAuth(testOtherUserId),
      payload: { upToSequence: String(1 + CONCURRENCY) },
    })
    expect(markReadRes.statusCode, markReadRes.body).toBe(200)
    const afterRead = await db.conversationParticipant.findFirst({
      where: { conversationId: conversation.id, userId: testOtherUserId },
    })
    expect(afterRead?.unreadCount).toBe(0)
    expect(afterRead?.lastReadSequence.toString()).toBe(String(1 + CONCURRENCY))

    // --- blocking prevents new messages for everyone, not just the blocker ---
    const blockRes = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation.id}/block`,
      headers: asAuth(testOtherUserId),
    })
    expect(blockRes.statusCode, blockRes.body).toBe(200)

    const blockedSendRes = await app.inject({
      method: 'POST',
      url: `/conversations/${conversation.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Can you still hear me?' },
    })
    expect(blockedSendRes.statusCode).toBe(403)
  })
})
