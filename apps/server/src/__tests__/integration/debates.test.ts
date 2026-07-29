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

async function withCampaign(userId: string, handle: string) {
  await db.campaign.create({ data: { ownerId: userId, handle, publicName: handle } })
  // Test harness's bearerAuth includes `campaign: {select: {id}}` on the
  // user it loads per-request, so nothing else needs to change for
  // request.user.campaign.id to resolve after this.
}

describe('debate challenges + session lifecycle (real database)', () => {
  it('challenge -> decline ends a ONE_ON_ONE challenge; a separate challenge -> accept converts to a scheduled Debate -> start/pause/complete -> transcript reuses Message infra', async () => {
    await withCampaign(testUserId, 'debate-initiator')
    await withCampaign(testOtherUserId, 'debate-invitee')

    // --- decline ends a ONE_ON_ONE challenge outright ---
    const declineChallengeRes = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: { inviteeCampaignIds: [(await db.campaign.findFirstOrThrow({ where: { ownerId: testOtherUserId } })).id] },
    })
    expect(declineChallengeRes.statusCode, declineChallengeRes.body).toBe(201)
    const declineChallenge = declineChallengeRes.json().data
    expect(declineChallenge.status).toBe('SENT')

    const declineRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${declineChallenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'DECLINE' },
    })
    expect(declineRes.statusCode, declineRes.body).toBe(200)
    expect(declineRes.json().data.status).toBe('DECLINED')

    // Responding again after the challenge is closed is a conflict.
    const respondAgainRes = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${declineChallenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'ACCEPT' },
    })
    expect(respondAgainRes.statusCode).toBe(409)

    // --- a fresh challenge, this time accepted, converts to a Debate ---
    const initiatorCampaign = await db.campaign.findFirstOrThrow({ where: { ownerId: testUserId } })
    const inviteeCampaign = await db.campaign.findFirstOrThrow({ where: { ownerId: testOtherUserId } })

    const challengeRes = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: { inviteeCampaignIds: [inviteeCampaign.id], proposedAt: new Date().toISOString() },
    })
    expect(challengeRes.statusCode, challengeRes.body).toBe(201)
    const challenge = challengeRes.json().data

    // A stranger (not initiator, not invitee) cannot respond.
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
    expect(acceptRes.json().data.status).toBe('CONVERTED')

    const debate = await db.debate.findUniqueOrThrow({ where: { challengeId: challenge.id } })
    expect(debate.status).toBe('SCHEDULED')
    expect(debate.channelId).not.toBeNull()

    const participantIds = (await db.debateParticipant.findMany({ where: { debateId: debate.id } })).map((p) => p.campaignId).sort()
    expect(participantIds).toEqual([initiatorCampaign.id, inviteeCampaign.id].sort())

    // --- a non-participant cannot start the debate ---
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

    // --- transcript reuses the exact Message/sequence infrastructure Conversations use ---
    async function postTranscriptMessage(senderId: string, body: string) {
      const channel = await db.messageChannel.update({ where: { id: debate.channelId! }, data: { nextSequence: { increment: 1 } } })
      return db.message.create({ data: { channelId: debate.channelId!, sequence: channel.nextSequence - 1n, senderId, body } })
    }
    await postTranscriptMessage(testUserId, 'Opening statement from the initiator.')
    await postTranscriptMessage(testOtherUserId, 'Rebuttal from the invitee.')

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
})
