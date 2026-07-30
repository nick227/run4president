import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, testUserId, testOtherUserId, testAdminUserId } from '../helpers'
import { incrementDebateViewers, decrementDebateViewers } from '../../services/DebateService'

const app = buildTestApp()

// Valid 1x1 transparent PNG — same fixture used elsewhere in this suite.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

async function uploadImage(userId: string) {
  const issued = await app.inject({
    method: 'POST',
    url: '/media/uploads',
    headers: asAuth(userId),
    payload: { kind: 'IMAGE', filename: 'attachment.png', contentType: 'image/png' },
  })
  expect(issued.statusCode, issued.body).toBe(201)
  const mediaId = issued.json().data.mediaId as string

  const uploaded = await app.inject({
    method: 'PUT',
    url: `/media/${mediaId}/content`,
    headers: asAuth(userId),
    payload: { contentBase64: PNG_BASE64, contentType: 'image/png' },
  })
  expect(uploaded.statusCode, uploaded.body).toBe(200)

  const completed = await app.inject({
    method: 'POST',
    url: `/media/${mediaId}/complete`,
    headers: asAuth(userId),
    payload: { width: 1, height: 1 },
  })
  expect(completed.statusCode, completed.body).toBe(200)
  return mediaId
}

async function createLiveDebate() {
  const initiator = await db.campaign.create({ data: { ownerId: testUserId, handle: `chat-initiator-${crypto.randomUUID().slice(0, 8)}`, publicName: 'Initiator' } })
  const invitee = await db.campaign.create({ data: { ownerId: testOtherUserId, handle: `chat-invitee-${crypto.randomUUID().slice(0, 8)}`, publicName: 'Invitee' } })
  const challenge = await db.debateChallenge.create({
    data: { initiatorCampaignId: initiator.id, format: 'ONE_ON_ONE', status: 'ACCEPTED', version: 1 },
  })
  const channel = await db.messageChannel.create({ data: { type: 'DEBATE' } })
  const debate = await db.debate.create({
    data: {
      challengeId: challenge.id,
      channelId: channel.id,
      title: 'Chat and reactions debate',
      durationMinutes: 30,
      format: 'ONE_ON_ONE',
      minParticipants: 2,
      maxParticipants: 2,
      startAt: new Date(),
      status: 'LIVE',
      participants: {
        createMany: {
          data: [
            { campaignId: initiator.id, status: 'CONFIRMED', joinedAt: new Date() },
            { campaignId: invitee.id, status: 'CONFIRMED', joinedAt: new Date() },
          ],
        },
      },
    },
  })
  return { debate, initiator, invitee }
}

describe('debate chat attachments and durable reaction counts', () => {
  it('sends a debate message with an image attachment and resolves its URL/kind in the transcript', async () => {
    const { debate } = await createLiveDebate()
    const mediaId = await uploadImage(testUserId)

    const sent = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Look at this chart', attachmentMediaId: mediaId },
    })
    expect(sent.statusCode, sent.body).toBe(201)
    expect(sent.json().data.attachmentMediaId).toBe(mediaId)
    expect(sent.json().data.attachmentMediaUrl).toBeTruthy()
    expect(sent.json().data.attachmentMediaKind).toBe('IMAGE')

    const transcript = await app.inject({
      method: 'GET',
      url: `/debates/${debate.id}/transcript`,
      headers: asAuth(testOtherUserId),
    })
    expect(transcript.statusCode, transcript.body).toBe(200)
    const message = transcript.json().data.find((m: any) => m.attachmentMediaId === mediaId)
    expect(message).toBeTruthy()
    expect(message.attachmentMediaUrl).toBe(sent.json().data.attachmentMediaUrl)
    expect(message.attachmentMediaKind).toBe('IMAGE')
  })

  it("never exposes a removed message's attachment even though the DB row still references it", async () => {
    const { debate } = await createLiveDebate()
    const mediaId = await uploadImage(testUserId)

    const sent = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'oops', attachmentMediaId: mediaId },
    })
    expect(sent.statusCode, sent.body).toBe(201)

    const removed = await app.inject({
      method: 'DELETE',
      url: `/debates/${debate.id}/messages/${sent.json().data.id}`,
      headers: asAuth(testAdminUserId),
    })
    expect(removed.statusCode, removed.body).toBe(200)
    expect(removed.json().data.attachmentMediaUrl).toBeNull()
    expect(removed.json().data.attachmentMediaKind).toBeNull()

    const transcript = await app.inject({
      method: 'GET',
      url: `/debates/${debate.id}/transcript`,
      headers: asAuth(testOtherUserId),
    })
    const message = transcript.json().data.find((m: any) => m.id === sent.json().data.id)
    expect(message.status).toBe('REMOVED')
    expect(message.attachmentMediaUrl).toBeNull()
  })

  it('persists reaction counts durably — a fresh GET reflects the running total, not just the live SSE delta', async () => {
    const { debate } = await createLiveDebate()

    for (let i = 0; i < 3; i++) {
      const res = await app.inject({
        method: 'POST',
        url: `/debates/${debate.id}/reactions`,
        headers: asAuth(testOtherUserId),
        payload: { kind: 'CLAP' },
      })
      expect(res.statusCode, res.body).toBe(200)
    }
    const agreeRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/reactions`,
      headers: asAuth(testOtherUserId),
      payload: { kind: 'AGREE' },
    })
    expect(agreeRes.statusCode, agreeRes.body).toBe(200)

    // The buffer flushes (and persists) once per second.
    await new Promise((resolve) => setTimeout(resolve, 1500))

    const fetched = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testUserId) })
    expect(fetched.statusCode, fetched.body).toBe(200)
    expect(fetched.json().data.reactionCounts).toMatchObject({ CLAP: 3, AGREE: 1 })

    // A second wave of reactions must add to the persisted total, not replace it.
    await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/reactions`,
      headers: asAuth(testOtherUserId),
      payload: { kind: 'CLAP' },
    })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    const fetchedAgain = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testUserId) })
    expect(fetchedAgain.json().data.reactionCounts).toMatchObject({ CLAP: 4, AGREE: 1 })
  }, 10000)

  it('exposes a live viewer count that counts every connection (not just participants) and decrements back on disconnect', async () => {
    const { debate } = await createLiveDebate()

    const baseline = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testUserId) })
    expect(baseline.json().data.viewerCount).toBe(0)

    // The real SSE handler calls these exact functions per connection —
    // exercised directly here since an SSE stream never completes, which
    // makes it awkward to drive through app.inject().
    incrementDebateViewers(debate.id)
    incrementDebateViewers(debate.id)
    const withTwoViewers = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testOtherUserId) })
    expect(withTwoViewers.json().data.viewerCount).toBe(2)

    decrementDebateViewers(debate.id)
    const withOneViewer = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testOtherUserId) })
    expect(withOneViewer.json().data.viewerCount).toBe(1)

    decrementDebateViewers(debate.id)
    const withNoViewers = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testOtherUserId) })
    expect(withNoViewers.json().data.viewerCount).toBe(0)

    // Never goes negative on a stray extra decrement (e.g. a race on disconnect).
    decrementDebateViewers(debate.id)
    const stillZero = await app.inject({ method: 'GET', url: `/debates/${debate.id}`, headers: asAuth(testOtherUserId) })
    expect(stillZero.json().data.viewerCount).toBe(0)
  })
})
