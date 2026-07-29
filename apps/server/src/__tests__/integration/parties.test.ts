// Real-database integration test for the Parties + memberships module
// (packages/api-spec/src/paths/parties.yaml, apps/server/src/services/PartyService.ts).
// Covers the two domain invariants documented in party.prisma that can't be
// expressed as Postgres constraints yet (no migrations, so no partial
// unique index): at most one ACTIVE membership per (partyId, userId), and
// leaderCampaignId must point at a campaign actually affiliated with this
// party. Also covers leader/moderator-only authorization on mutations.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, testUserId, testOtherUserId } from '../helpers'

const app = buildTestApp()

describe('parties + memberships (real database)', () => {
  it('create -> creator is LEADER -> join/leave/role changes -> optimistic concurrency -> leaderCampaignId invariant', async () => {
    // --- create: creator becomes LEADER ---
    const createRes = await app.inject({
      method: 'POST',
      url: '/parties',
      headers: asAuth(testUserId),
      payload: { name: 'Test Party', handle: 'test-party', platformStatement: 'For testing.' },
    })
    expect(createRes.statusCode, createRes.body).toBe(201)
    const party = createRes.json().data
    expect(party.version).toBe(1)

    const creatorMembership = await db.partyMembership.findFirst({
      where: { partyId: party.id, userId: testUserId },
    })
    expect(creatorMembership?.role).toBe('LEADER')
    expect(creatorMembership?.status).toBe('ACTIVE')

    // --- a second user joins as a plain member ---
    const joinRes = await app.inject({
      method: 'POST',
      url: `/parties/${party.id}/memberships`,
      headers: asAuth(testOtherUserId),
    })
    expect(joinRes.statusCode, joinRes.body).toBe(201)
    expect(joinRes.json().data.role).toBe('MEMBER')
    expect(joinRes.json().data.status).toBe('ACTIVE')

    // --- joining again while already active is rejected, not silently duplicated ---
    const duplicateJoinRes = await app.inject({
      method: 'POST',
      url: `/parties/${party.id}/memberships`,
      headers: asAuth(testOtherUserId),
    })
    expect(duplicateJoinRes.statusCode).toBe(409)
    const activeMembershipCount = await db.partyMembership.count({
      where: { partyId: party.id, userId: testOtherUserId, status: 'ACTIVE' },
    })
    expect(activeMembershipCount).toBe(1)

    // --- listMemberships reflects both ---
    const listRes = await app.inject({
      method: 'GET',
      url: `/parties/${party.id}/memberships`,
      headers: asAuth(testUserId),
    })
    expect(listRes.statusCode, listRes.body).toBe(200)
    expect(listRes.json().data).toHaveLength(2)

    // --- a plain member cannot update the party ---
    const forbiddenUpdateRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}`,
      headers: asAuth(testOtherUserId),
      payload: { version: 1, name: 'Hijacked Name' },
    })
    expect(forbiddenUpdateRes.statusCode).toBe(403)

    // --- the leader can update, with optimistic concurrency enforced ---
    const staleUpdateRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}`,
      headers: asAuth(testUserId),
      payload: { version: 999, name: 'Wrong Version' },
    })
    expect(staleUpdateRes.statusCode).toBe(409)

    const updateRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}`,
      headers: asAuth(testUserId),
      payload: { version: 1, name: 'Renamed Party' },
    })
    expect(updateRes.statusCode, updateRes.body).toBe(200)
    expect(updateRes.json().data.name).toBe('Renamed Party')
    expect(updateRes.json().data.version).toBe(2)

    // --- leaderCampaignId must point at a campaign actually affiliated with this party ---
    const unaffiliatedCampaign = await db.campaign.create({
      data: { ownerId: testOtherUserId, handle: 'unaffiliated-candidate', publicName: 'Unaffiliated Candidate' },
    })
    const badLeaderCampaignRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}`,
      headers: asAuth(testUserId),
      payload: { version: 2, leaderCampaignId: unaffiliatedCampaign.id },
    })
    expect(badLeaderCampaignRes.statusCode).toBe(409)

    const affiliatedCampaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'affiliated-candidate',
        publicName: 'Affiliated Candidate',
        currentPartyId: party.id,
      },
    })
    const goodLeaderCampaignRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}`,
      headers: asAuth(testUserId),
      payload: { version: 2, leaderCampaignId: affiliatedCampaign.id },
    })
    expect(goodLeaderCampaignRes.statusCode, goodLeaderCampaignRes.body).toBe(200)
    expect(goodLeaderCampaignRes.json().data.leaderCampaignId).toBe(affiliatedCampaign.id)

    // --- leader promotes the other member to MODERATOR ---
    const promoteRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}/memberships/${testOtherUserId}`,
      headers: asAuth(testUserId),
      payload: { role: 'MODERATOR' },
    })
    expect(promoteRes.statusCode, promoteRes.body).toBe(200)
    expect(promoteRes.json().data.role).toBe('MODERATOR')

    // --- cannot use updatePartyMembership on yourself ---
    const selfUpdateRes = await app.inject({
      method: 'PATCH',
      url: `/parties/${party.id}/memberships/${testUserId}`,
      headers: asAuth(testUserId),
      payload: { role: 'MEMBER' },
    })
    expect(selfUpdateRes.statusCode).toBe(403)

    // --- the member leaves, then leaving again finds no active membership ---
    const leaveRes = await app.inject({
      method: 'DELETE',
      url: `/parties/${party.id}/memberships/me`,
      headers: asAuth(testOtherUserId),
    })
    expect(leaveRes.statusCode, leaveRes.body).toBe(200)

    const leftRow = await db.partyMembership.findFirst({ where: { partyId: party.id, userId: testOtherUserId } })
    expect(leftRow?.status).toBe('LEFT')
    expect(leftRow?.leftAt).not.toBeNull()

    const secondLeaveRes = await app.inject({
      method: 'DELETE',
      url: `/parties/${party.id}/memberships/me`,
      headers: asAuth(testOtherUserId),
    })
    expect(secondLeaveRes.statusCode).toBe(404)
  })
})
