// A challenge converts to a Debate in the same transaction as its creation
// (DebateService.createChallenge) — an "instant" debate goes LIVE the
// moment it's created, before the invitee has even responded. Debates were
// previously visible to anyone the instant they existed regardless of
// participant acceptance, leaking pending invitations, proposed
// dates/participants, and declined/canceled challenges to the public. This
// file proves the fix: a debate/challenge is participants-only (or
// staff-only) until every invitee has resolved past INVITED, and a
// fully-declined (CANCELED) debate never becomes public.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, asAdmin, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

async function withCampaign(userId: string, handle: string) {
  return db.campaign.create({ data: { ownerId: userId, handle, publicName: handle } })
}

async function randomMember() {
  const user = await db.user.create({
    data: { email: `bystander-${crypto.randomUUID()}@test.local`, passwordHash: 'x' },
  })
  return user.id
}

async function createInstantChallenge(initiatorId: string, inviteeCampaignId: string, title: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/debate-challenges',
    headers: asAuth(initiatorId),
    payload: { title, durationMinutes: 30, inviteeCampaignIds: [inviteeCampaignId] },
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json().data as { id: string; debateId: string }
}

describe('debate/challenge visibility follows acceptance, not just status', () => {
  it('hides a pending (un-accepted) instant debate from a random member, but shows it to its own participants and staff — then reveals it to everyone once accepted', async () => {
    await withCampaign(testUserId, `pending-initiator-${crypto.randomUUID().slice(0, 6)}`)
    const inviteeCampaign = await withCampaign(testOtherUserId, `pending-invitee-${crypto.randomUUID().slice(0, 6)}`)
    const bystanderId = await randomMember()

    const challenge = await createInstantChallenge(testUserId, inviteeCampaign.id, 'Pending acceptance test')
    const debateId = challenge.debateId

    // Debate is LIVE immediately, invitee is still INVITED.
    const debateRow = await db.debate.findUniqueOrThrow({ where: { id: debateId } })
    expect(debateRow.status).toBe('LIVE')

    // Random authenticated member: hidden everywhere.
    expect((await app.inject({ method: 'GET', url: '/debates', headers: asAuth(bystanderId) })).json().data.some((d: any) => d.id === debateId)).toBe(false)
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(bystanderId) })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}/transcript`, headers: asAuth(bystanderId) })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}/results`, headers: asAuth(bystanderId) })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: `/debate-challenges/${challenge.id}`, headers: asAuth(bystanderId) })).statusCode).toBe(404)

    // Same for a fully anonymous (unauthenticated) caller.
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}` })).statusCode).toBe(404)

    // Its own participants can see it: initiator...
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(testUserId) })).statusCode).toBe(200)
    // ...and the still-pending invitee.
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(testOtherUserId) })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: `/debate-challenges/${challenge.id}`, headers: asAuth(testOtherUserId) })).statusCode).toBe(200)

    // Staff can see it too.
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAdmin() })).statusCode).toBe(200)

    // Invitee accepts — now every invitee has resolved, so it's public.
    const accept = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${challenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'ACCEPT' },
    })
    expect(accept.statusCode, accept.body).toBe(200)

    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(bystanderId) })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}` })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/debates', headers: asAuth(bystanderId) })).json().data.some((d: any) => d.id === debateId)).toBe(true)
  })

  it('never makes a fully-declined (CANCELED) debate public, even though it once existed and was LIVE', async () => {
    const inviteeCampaign = await withCampaign(testOtherUserId, `decline-invitee-${crypto.randomUUID().slice(0, 6)}`)
    await withCampaign(testUserId, `decline-initiator-${crypto.randomUUID().slice(0, 6)}`)
    const bystanderId = await randomMember()

    const challenge = await createInstantChallenge(testUserId, inviteeCampaign.id, 'Decline cancels test')
    const debateId = challenge.debateId

    const decline = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${challenge.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'DECLINE' },
    })
    expect(decline.statusCode, decline.body).toBe(200)
    expect(decline.json().data.status).toBe('DECLINED')

    const debateRow = await db.debate.findUniqueOrThrow({ where: { id: debateId } })
    expect(debateRow.status).toBe('CANCELED')

    // Never public, for anyone uninvolved — not the directory, not direct access.
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(bystanderId) })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: '/debates', headers: asAuth(bystanderId) })).json().data.some((d: any) => d.id === debateId)).toBe(false)

    // Its own participants can still see the record of what happened.
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(testUserId) })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: `/debates/${debateId}`, headers: asAuth(testOtherUserId) })).statusCode).toBe(200)
  })

  it('scopes listChallenges to the caller\'s own challenges by default, and getChallenge 404s for an uninvolved member', async () => {
    const inviteeCampaign = await withCampaign(testOtherUserId, `list-invitee-${crypto.randomUUID().slice(0, 6)}`)
    await withCampaign(testUserId, `list-initiator-${crypto.randomUUID().slice(0, 6)}`)
    const bystanderId = await randomMember()

    const challenge = await createInstantChallenge(testUserId, inviteeCampaign.id, 'List scoping test')

    const bystanderList = await app.inject({ method: 'GET', url: '/debate-challenges', headers: asAuth(bystanderId) })
    expect(bystanderList.statusCode, bystanderList.body).toBe(200)
    expect(bystanderList.json().data.some((c: any) => c.id === challenge.id)).toBe(false)

    const initiatorList = await app.inject({ method: 'GET', url: '/debate-challenges', headers: asAuth(testUserId) })
    expect(initiatorList.json().data.some((c: any) => c.id === challenge.id)).toBe(true)

    const adminList = await app.inject({ method: 'GET', url: '/debate-challenges', headers: asAdmin() })
    expect(adminList.json().data.some((c: any) => c.id === challenge.id)).toBe(true)

    expect((await app.inject({ method: 'GET', url: `/debate-challenges/${challenge.id}`, headers: asAuth(bystanderId) })).statusCode).toBe(404)
  })
})
