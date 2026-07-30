// Real-database integration test for debate challenges + the debate
// session lifecycle (packages/api-spec/src/paths/debates.yaml,
// apps/server/src/services/DebateService.ts). The key thing this proves:
// once a challenge is fully accepted, the resulting Debate reuses the
// exact same MessageChannel/Message infrastructure Conversations use
// (messaging.prisma's own comment says so) — same sequence semantics, same
// transcript pagination contract as MessagingService.listMessages.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

async function withCampaign(userId: string, handle: string) {
  await db.campaign.create({ data: { ownerId: userId, handle, publicName: handle } })
}

async function readyThumbnail(ownerId: string) {
  const issued = await app.inject({
    method: 'POST',
    url: '/media/uploads',
    headers: asAuth(ownerId),
    payload: { kind: 'IMAGE', filename: 'debate.png', contentType: 'image/png' },
  })
  expect(issued.statusCode, issued.body).toBe(201)
  const mediaId = issued.json().data.mediaId as string
  const uploaded = await app.inject({
    method: 'PUT',
    url: `/media/${mediaId}/content`,
    headers: asAuth(ownerId),
    payload: { contentBase64: PNG_BASE64, contentType: 'image/png' },
  })
  expect(uploaded.statusCode, uploaded.body).toBe(200)
  const completed = await app.inject({
    method: 'POST',
    url: `/media/${mediaId}/complete`,
    headers: asAuth(ownerId),
    payload: { width: 1, height: 1 },
  })
  expect(completed.statusCode, completed.body).toBe(200)
  return mediaId
}

describe('debate challenges + session lifecycle (real database)', () => {
  it('send creates debate immediately; decline cancels; accept confirms; start/pause/complete; transcript reuses Message infra', async () => {
    await withCampaign(testUserId, 'debate-initiator')
    await withCampaign(testOtherUserId, 'debate-invitee')

    const inviteeCampaign = await db.campaign.findFirstOrThrow({ where: { ownerId: testOtherUserId } })

    // --- instant send without an optional thumbnail creates LIVE debate + inbox rows ---
    const declineChallengeRes = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: {
        title: 'Instant decline test',
        durationMinutes: 30,
        inviteeCampaignIds: [inviteeCampaign.id],
      },
    })
    expect(declineChallengeRes.statusCode, declineChallengeRes.body).toBe(201)
    const declineChallenge = declineChallengeRes.json().data
    expect(declineChallenge.status).toBe('CONVERTED')
    expect(declineChallenge.debateId).toBeTruthy()

    const creatorNotifs = await db.notification.findMany({
      where: { userId: testUserId, dedupeKey: `debate_created:${declineChallenge.debateId}` },
    })
    expect(creatorNotifs).toHaveLength(1)
    expect(creatorNotifs[0]!.href).toBe(`/debates/${declineChallenge.debateId}`)

    const inviteeNotifs = await db.notification.findMany({
      where: { userId: testOtherUserId, dedupeKey: `debate_invite:${declineChallenge.debateId}` },
    })
    expect(inviteeNotifs).toHaveLength(1)

    const liveDebate = await db.debate.findUniqueOrThrow({ where: { id: declineChallenge.debateId } })
    expect(liveDebate.status).toBe('LIVE')
    expect(liveDebate.title).toBe('Instant decline test')

    const declineRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${declineChallenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'DECLINE' },
    })
    expect(declineRes.statusCode, declineRes.body).toBe(200)
    expect(declineRes.json().data.status).toBe('DECLINED')
    const canceled = await db.debate.findUniqueOrThrow({ where: { id: declineChallenge.debateId } })
    expect(canceled.status).toBe('CANCELED')

    const respondAgainRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${declineChallenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'ACCEPT' },
    })
    expect(respondAgainRes.statusCode).toBe(409)

    // --- scheduled challenge: Debate SCHEDULED immediately; accept confirms invitee ---
    const initiatorCampaign = await db.campaign.findFirstOrThrow({ where: { ownerId: testUserId } })
    const future = new Date(Date.now() + 60 * 60_000).toISOString()
    const thumb2 = await readyThumbnail(testUserId)

    const challengeRes = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: {
        title: 'Scheduled policy debate',
        description: 'Economy and jobs',
        durationMinutes: 60,
        thumbnailMediaId: thumb2,
        inviteeCampaignIds: [inviteeCampaign.id],
        proposedAt: future,
      },
    })
    expect(challengeRes.statusCode, challengeRes.body).toBe(201)
    const challenge = challengeRes.json().data
    expect(challenge.debateId).toBeTruthy()

    const debate = await db.debate.findUniqueOrThrow({ where: { id: challenge.debateId } })
    expect(debate.status).toBe('SCHEDULED')
    expect(debate.title).toBe('Scheduled policy debate')
    expect(debate.durationMinutes).toBe(60)

    const stranger = await db.user.create({ data: { email: 'debate-stranger@test.local', passwordHash: 'x' } })
    await withCampaign(stranger.id, 'debate-stranger-campaign')
    const strangerRespondRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${challenge.id}/respond`,
      headers: asAuth(stranger.id),
      payload: { action: 'ACCEPT' },
    })
    expect(strangerRespondRes.statusCode).toBe(403)

    const acceptRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${challenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'ACCEPT' },
    })
    expect(acceptRes.statusCode, acceptRes.body).toBe(200)
    expect(acceptRes.json().data.status).toBe('ACCEPTED')

    const inviteeParticipant = await db.debateParticipant.findFirstOrThrow({
      where: { debateId: debate.id, campaignId: inviteeCampaign.id },
    })
    expect(inviteeParticipant.status).toBe('CONFIRMED')

    const participantIds = (await db.debateParticipant.findMany({ where: { debateId: debate.id } })).map((p) => p.campaignId).sort()
    expect(participantIds).toEqual([initiatorCampaign.id, inviteeCampaign.id].sort())

    // --- creator can cancel is tested separately; stranger cannot start ---
    const strangerStartRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/start`,
      headers: asAuth(stranger.id),
    })
    expect(strangerStartRes.statusCode).toBe(403)

    // --- a participant starts it ---
    const startRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/start`,
      headers: asAuth(testUserId),
    })
    expect(startRes.statusCode, startRes.body).toBe(200)
    expect(startRes.json().data.status).toBe('LIVE')

    // --- transcript reuses the exact Message/sequence infrastructure Conversations use ---
    async function postTranscriptMessage(userId: string, body: string) {
      const res = await app.inject({
        method: 'POST',
        url: `/debates/${debate.id}/messages`,
        headers: asAuth(userId),
        payload: { body },
      })
      expect(res.statusCode).toBe(201)
      return res.json().data
    }
    await postTranscriptMessage(testUserId, 'Opening statement from the initiator.')
    await postTranscriptMessage(testOtherUserId, 'Rebuttal from the invitee.')

    // --- a non-moderator cannot pause ---
    const nonModPauseRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/pause`,
      headers: asAuth(testUserId),
    })
    expect(nonModPauseRes.statusCode).toBe(403)

    // --- a moderator can pause ---
    const pauseRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/pause`,
      headers: asAuth(testAdminUserId),
    })
    expect(pauseRes.statusCode, pauseRes.body).toBe(200)
    expect(pauseRes.json().data.status).toBe('INTERRUPTED')


    const transcriptRes = await app.inject({ method: 'GET', url: `/debates/${debate.id}/transcript` })
    expect(transcriptRes.statusCode, transcriptRes.body).toBe(200)
    expect(transcriptRes.json().data).toHaveLength(2)
    expect(transcriptRes.json().data[0].sequence).toBe('1')
    expect(transcriptRes.json().data[0].body).toBe('Opening statement from the initiator.')

    // --- a participant completes the (interrupted) debate ---
    const completeRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/complete`,
      headers: asAuth(testOtherUserId),
    })
    expect(completeRes.statusCode, completeRes.body).toBe(200)
    expect(completeRes.json().data.status).toBe('COMPLETED')

    // Completing again is a conflict, not a silent no-op.
    const completeAgainRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/complete`,
      headers: asAuth(testOtherUserId),
    })
    expect(completeAgainRes.statusCode).toBe(409)
  })

  it('debate correctness, hardening and moderation (concurrency, mute, removal, rate limits)', async () => {
    const strangerUser = await db.user.create({ data: { email: 'stranger-hardening@test.com', passwordHash: 'x' } })
    const initiator = await db.campaign.create({ data: { ownerId: testUserId, handle: 'initiator-hard', publicName: 'Initiator Hard' } })
    const invitee = await db.campaign.create({ data: { ownerId: testOtherUserId, handle: 'invitee-hard', publicName: 'Invitee Hard' } })

    const challenge = await db.debateChallenge.create({
      data: {
        initiatorCampaignId: initiator.id,
        format: 'ONE_ON_ONE',
        status: 'ACCEPTED',
        version: 1,
      }
    })

    const channel = await db.messageChannel.create({ data: { type: 'DEBATE' } })
    const debate = await db.debate.create({
      data: {
        challengeId: challenge.id,
        channelId: channel.id,
        title: 'Message gate debate',
        durationMinutes: 30,
        format: 'ONE_ON_ONE',
        minParticipants: 2,
        maxParticipants: 2,
        startAt: new Date(),
        status: 'SCHEDULED',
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

    // Scheduled debate does not accept messages
    const msgScheduledRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Statement' },
    })
    expect(msgScheduledRes.statusCode).toBe(409)

    // Start debate
    await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/start`,
      headers: asAuth(testUserId),
    })

    // Stranger cannot send messages
    const msgStrangerRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(strangerUser.id),
      payload: { body: 'Statement' },
    })
    expect(msgStrangerRes.statusCode).toBe(403)

    // Message length limit (exceeds 2000 chars)
    const longBody = 'a'.repeat(2001)
    const msgLongRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: longBody },
    })
    expect(msgLongRes.statusCode).toBe(400)

    // Successful message send
    const msgOkRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Hello world', clientId: 'msg-client-1' },
    })
    expect(msgOkRes.statusCode).toBe(201)
    const msgId = msgOkRes.json().data.id

    // Idempotency test (duplicate clientId)
    const msgDupRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Hello world different body', clientId: 'msg-client-1' },
    })
    expect(msgDupRes.statusCode).toBe(201)
    expect(msgDupRes.json().data.id).toBe(msgId)
    expect(msgDupRes.json().data.body).toBe('Hello world')

    // Rate limit check
    const msgRateRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Too fast' },
    })
    expect(msgRateRes.statusCode).toBe(429)

    // Moderation: Mute participant
    const muteRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/participants/${initiator.id}/mute`,
      headers: asAuth(testAdminUserId),
    })
    expect(muteRes.statusCode).toBe(200)

    // Verify muted participant cannot send messages (even after rate limit time, but we test immediately)
    const msgMutedRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Muted statement' },
    })
    expect(msgMutedRes.statusCode).toBe(403)
    expect(msgMutedRes.json().error).toContain('muted')

    // Moderation: Unmute participant
    const unmuteRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/participants/${initiator.id}/unmute`,
      headers: asAuth(testAdminUserId),
    })
    expect(unmuteRes.statusCode).toBe(200)

    // Moderation: Remove message
    const removeMsgRes = await app.inject({
      method: 'DELETE',
      url: `/debates/${debate.id}/messages/${msgId}`,
      headers: asAuth(testAdminUserId),
    })
    expect(removeMsgRes.statusCode).toBe(200)
    // Body is blanked (not a server-side placeholder string) — the client
    // renders the "Removed" state off `status`, same as every other
    // moderated-content pattern in this app.
    expect(removeMsgRes.json().data.status).toBe('REMOVED')
    expect(removeMsgRes.json().data.body).toBe('')

    // Moderation: Remove participant
    const removePartRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/participants/${initiator.id}/remove`,
      headers: asAuth(testAdminUserId),
    })
    expect(removePartRes.statusCode).toBe(200)

    // Verify removed participant cannot send messages anymore
    const msgRemovedRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/messages`,
      headers: asAuth(testUserId),
      payload: { body: 'Removed statement' },
    })
    expect(msgRemovedRes.statusCode).toBe(403)
  })

  it('debate audience experience features (reactions, timers, rounds, reports, audience voting)', async () => {
    const initiator = await db.campaign.create({ data: { ownerId: testUserId, handle: 'initiator-aud', publicName: 'Initiator Aud' } })
    const invitee = await db.campaign.create({ data: { ownerId: testOtherUserId, handle: 'invitee-aud', publicName: 'Invitee Aud' } })

    const challenge = await db.debateChallenge.create({
      data: {
        initiatorCampaignId: initiator.id,
        format: 'ONE_ON_ONE',
        status: 'ACCEPTED',
        version: 1,
      }
    })

    const channel = await db.messageChannel.create({ data: { type: 'DEBATE' } })
    const debate = await db.debate.create({
      data: {
        challengeId: challenge.id,
        channelId: channel.id,
        title: 'Audience features debate',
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

    // 1. Submit reaction
    const reactRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/reactions`,
      headers: asAuth(testUserId),
      payload: { kind: 'CLAP' },
    })
    expect(reactRes.statusCode).toBe(200)
    expect(reactRes.json().status).toBe('ok')

    // 2. Advance round (moderator only)
    const advModRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/rounds/next`,
      headers: asAuth(testAdminUserId),
    })
    expect(advModRes.statusCode).toBe(200)
    expect(advModRes.json().data.currentRound).toBe(2)

    // Non-moderator cannot advance round
    const advUserRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/rounds/next`,
      headers: asAuth(testUserId),
    })
    expect(advUserRes.statusCode).toBe(403)

    // 3. Start timer
    const timerRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/timer/start`,
      headers: asAuth(testAdminUserId),
      payload: { duration: 60, activeSpeakerId: initiator.id },
    })
    expect(timerRes.statusCode).toBe(200)
    expect(timerRes.json().data.activeSpeakerId).toBe(initiator.id)
    expect(timerRes.json().data.roundEndsAt).not.toBeNull()

    // 4. Cast audience vote
    const voteRes = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/vote`,
      headers: asAuth(testUserId),
      payload: { campaignId: initiator.id },
    })
    expect(voteRes.statusCode).toBe(200)
    expect(voteRes.json().status).toBe('ok')

    // Get results
    const resultsRes = await app.inject({
      method: 'GET',
      url: `/debates/${debate.id}/results`,
    })
    expect(resultsRes.statusCode).toBe(200)
    const voteData = resultsRes.json().data
    expect(voteData.find((r: any) => r.campaignId === initiator.id).votes).toBe(1)

    // 5. Moderator retrieve reports
    const reportListRes = await app.inject({
      method: 'GET',
      url: `/debates/${debate.id}/reports`,
      headers: asAuth(testAdminUserId),
    })
    expect(reportListRes.statusCode).toBe(200)
    expect(reportListRes.json().data).toBeDefined()
  })
})

