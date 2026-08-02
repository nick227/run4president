// Real-database integration test for party leadership elections
// (packages/api-spec/src/paths/elections.yaml, apps/server/src/services/ElectionService.ts).
// There is no create/update endpoint for elections in the API contract —
// elections are seeded/created directly against the DB (same as
// prisma/seed/voting.ts does) — so this test does the same rather than
// fabricating a write path that doesn't exist.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, expectPublicReadMatrix, testUserId, testOtherUserId } from '../helpers'

const app = buildTestApp()

async function makeCampaign(ownerId: string, handle: string, partyId?: string) {
  return db.campaign.create({
    data: { ownerId, handle, publicName: handle, currentPartyId: partyId },
  })
}

describe('party leadership elections (real database)', () => {
  it('keeps every legacy term state public while treating party scope as ballot eligibility', async () => {
    const party = await db.party.create({ data: { name: 'Public History Party', handle: 'public-history-party' } })
    const now = Date.now()
    const statuses = ['SCHEDULED', 'OPEN', 'CLOSED', 'CERTIFIED', 'CANCELED'] as const
    const elections = await Promise.all(statuses.map((status, index) => db.election.create({
      data: {
        kind: index === 1 ? 'PARTY_LEADERSHIP' : 'PRESIDENTIAL_RANKING',
        partyId: index === 1 ? party.id : null,
        windowStart: new Date(now + 60_000),
        windowEnd: new Date(now + 120_000),
        status,
      },
    })))

    await expectPublicReadMatrix({
      app,
      collectionUrl: '/elections',
      detailUrl: (id) => `/elections/${id}`,
      records: elections.map((election) => ({
        id: election.id,
        inAnonymousCollection: true,
        anonymousDetailStatus: 200,
      })),
    })
  })

  it('only active party members may vote -> ballot admits only eligible on-ballot candidates -> one ballot per voter -> no duplicate candidate ids', async () => {
    const party = await db.party.create({ data: { name: 'Ballot Test Party', handle: 'ballot-test-party' } })

    // testUserId is an active member (can vote); testOtherUserId is not.
    await db.partyMembership.create({
      data: { partyId: party.id, userId: testUserId, role: 'MEMBER', status: 'ACTIVE' },
    })

    const thirdUser = await db.user.create({ data: { email: 'ballot-outside@test.local', passwordHash: 'x' } })

    const eligibleCampaign = await makeCampaign(testUserId, 'ballot-eligible-candidate', party.id)
    const pendingCampaign = await makeCampaign(testOtherUserId, 'ballot-pending-candidate', party.id)
    const outsideCampaign = await makeCampaign(thirdUser.id, 'ballot-outside-candidate')

    const election = await db.election.create({
      data: {
        kind: 'PARTY_LEADERSHIP',
        partyId: party.id,
        windowStart: new Date(Date.now() - 1000),
        windowEnd: new Date(Date.now() + 60_000),
        status: 'OPEN',
      },
    })

    const eligibleCandidate = await db.electionCandidate.create({
      data: { electionId: election.id, campaignId: eligibleCampaign.id, eligibilityStatus: 'ELIGIBLE' },
    })
    const pendingCandidate = await db.electionCandidate.create({
      data: { electionId: election.id, campaignId: pendingCampaign.id, eligibilityStatus: 'PENDING' },
    })
    // Not admitted to this election's ballot at all.
    const outsideElection = await db.election.create({
      data: {
        kind: 'PARTY_LEADERSHIP',
        windowStart: new Date(),
        windowEnd: new Date(Date.now() + 60_000),
        status: 'OPEN',
      },
    })
    const outsideCandidate = await db.electionCandidate.create({
      data: { electionId: outsideElection.id, campaignId: outsideCampaign.id, eligibilityStatus: 'ELIGIBLE' },
    })

    // --- listElectionCandidates returns every admitted candidate, whatever their status ---
    const listRes = await app.inject({ method: 'GET', url: `/elections/${election.id}/candidates` })
    expect(listRes.statusCode, listRes.body).toBe(200)
    expect(listRes.json().data.map((c: any) => c.id).sort()).toEqual([eligibleCandidate.id, pendingCandidate.id].sort())

    // --- a non-member cannot vote in a party-scoped election ---
    const nonMemberRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testOtherUserId),
      payload: { electionCandidateIds: [eligibleCandidate.id] },
    })
    expect(nonMemberRes.statusCode).toBe(403)

    // --- a candidate not on this election's ballot is rejected ---
    const wrongElectionRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testUserId),
      payload: { electionCandidateIds: [outsideCandidate.id] },
    })
    expect(wrongElectionRes.statusCode).toBe(400)

    // --- a PENDING (not yet ELIGIBLE) candidate cannot receive votes ---
    const notEligibleRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testUserId),
      payload: { electionCandidateIds: [pendingCandidate.id] },
    })
    expect(notEligibleRes.statusCode).toBe(409)

    // --- duplicate candidate ids in one ballot are rejected outright ---
    const duplicateIdsRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testUserId),
      payload: { electionCandidateIds: [eligibleCandidate.id, eligibleCandidate.id] },
    })
    expect(duplicateIdsRes.statusCode).toBe(400)

    // --- the real vote: active member, eligible on-ballot candidate ---
    const castRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testUserId),
      payload: { electionCandidateIds: [eligibleCandidate.id] },
    })
    expect(castRes.statusCode, castRes.body).toBe(201)
    expect(castRes.json().data.assuranceTier).toBe('HIGH')

    const voteRows = await db.electionVote.findMany({ where: { ballotId: castRes.json().data.id } })
    expect(voteRows).toHaveLength(1)
    expect(voteRows[0]?.electionCandidateId).toBe(eligibleCandidate.id)

    // --- casting a second ballot for the same election is a conflict, not a silent overwrite ---
    const secondBallotRes = await app.inject({
      method: 'POST',
      url: `/elections/${election.id}/ballots`,
      headers: asAuth(testUserId),
      payload: { electionCandidateIds: [eligibleCandidate.id] },
    })
    expect(secondBallotRes.statusCode).toBe(409)
    const ballotCount = await db.electionBallot.count({ where: { electionId: election.id, voterId: testUserId } })
    expect(ballotCount).toBe(1)
  })
})

describe('presidential terms + current president (real database)', () => {
  it('results tally the continuous CandidateVote stream (no discrete ballot, no admission roster) -> a campaign launched mid-term is automatically included the moment it has a vote -> current president resolves to the in-progress term leader -> falls back to the last certified term once the current one lapses', async () => {
    const leaderCampaign = await makeCampaign(testUserId, 'president-leader-candidate')
    const runnerUpCampaign = await makeCampaign(testOtherUserId, 'president-runner-up-candidate')

    const currentTerm = await db.election.create({
      data: {
        kind: 'PRESIDENTIAL_RANKING',
        windowStart: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        windowEnd: new Date(Date.now() + 80 * 24 * 60 * 60 * 1000),
        status: 'OPEN',
        resultState: 'LIVE_PROVISIONAL',
      },
    })
    // Deliberately no ElectionCandidate rows created for any of these
    // three campaigns — that's the whole point. Every user runs for
    // President by default; there is no admission step for this kind.

    // No discrete ballot mechanism for this kind — votes are the ordinary
    // continuous CandidateVote stream, same table VotingService writes to.
    // Explicit createdAt safely inside the term window — later in this test
    // windowEnd gets moved to "1 second ago" to simulate the term lapsing,
    // and these rows must still fall before that new windowEnd (a
    // default-now() createdAt could otherwise land after it, depending on
    // exact test timing, and get wrongly excluded from the tally).
    const voteCreatedAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
    const thirdUser = await db.user.create({ data: { email: 'president-voter@test.local', passwordHash: 'x' } })
    await db.candidateVote.createMany({
      data: [
        { voterId: testUserId, campaignId: leaderCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
        { voterId: testOtherUserId, campaignId: leaderCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
        { voterId: thirdUser.id, campaignId: leaderCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
        { voterId: testUserId, campaignId: runnerUpCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
      ],
    })

    // --- a brand-new campaign "launches" after the term is already
    // underway. Under the old ElectionCandidate-admission design this
    // campaign would never have been added to the roster and its votes
    // would have been silently excluded from the tally entirely — not
    // just ranked last, absent. Proving it now lands in the middle of the
    // ranking (more votes than the runner-up, fewer than the leader) is
    // the real regression test for that fix. ---
    const lateJoinerCampaign = await makeCampaign(thirdUser.id, 'president-late-joiner-candidate')
    await db.candidateVote.createMany({
      data: [
        { voterId: testUserId, campaignId: lateJoinerCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
        { voterId: testOtherUserId, campaignId: lateJoinerCampaign.id, decision: 'ACCEPTED', assuranceTier: 'ELEVATED', policyVersion: 'v1', createdAt: voteCreatedAt },
      ],
    })

    const resultsRes = await app.inject({ method: 'GET', url: `/elections/${currentTerm.id}/results` })
    expect(resultsRes.statusCode, resultsRes.body).toBe(200)
    const resultsBody = resultsRes.json().data
    const ranked = resultsBody.candidates
    expect(ranked[0]).toMatchObject({ campaignId: leaderCampaign.id, voteCount: 3, rank: 1 })
    expect(ranked[1]).toMatchObject({ campaignId: lateJoinerCampaign.id, voteCount: 2, rank: 2 })
    expect(ranked[2]).toMatchObject({ campaignId: runnerUpCampaign.id, voteCount: 1, rank: 3 })
    // electionCandidateId has no real ElectionCandidate row to reference
    // for this kind — it deliberately equals campaignId (see the API
    // schema's own comment on this field).
    expect(ranked[1].electionCandidateId).toBe(lateJoinerCampaign.id)

    // 3 + 1 + 2 ACCEPTED votes seeded above (leader / runner-up / late joiner).
    expect(resultsBody.participation).toEqual({ totalVotes: 6 })
    // Guest path — softAuth with no cookie → myVotes is null.
    expect(resultsBody.myVotes).toBeNull()

    const myResultsRes = await app.inject({
      method: 'GET',
      url: `/elections/${currentTerm.id}/results`,
      headers: asAuth(testUserId),
    })
    expect(myResultsRes.statusCode, myResultsRes.body).toBe(200)
    const myVotes = myResultsRes.json().data.myVotes
    expect(myVotes.voteCount).toBe(3)
    expect(myVotes.byCampaign).toHaveLength(3)
    expect(myVotes.byCampaign).toEqual(
      expect.arrayContaining([
        { campaignId: leaderCampaign.id, voteCount: 1 },
        { campaignId: runnerUpCampaign.id, voteCount: 1 },
        { campaignId: lateJoinerCampaign.id, voteCount: 1 },
      ]),
    )

    const listRes = await app.inject({
      method: 'GET',
      url: `/elections?kind=PRESIDENTIAL_RANKING&status=OPEN`,
      headers: asAuth(testUserId),
    })
    expect(listRes.statusCode, listRes.body).toBe(200)
    const listed = listRes.json().data.find((e: { id: string }) => e.id === currentTerm.id)
    expect(listed.participation).toEqual({ totalVotes: 6 })
    expect(listed.myVotes.voteCount).toBe(3)

    // --- current president resolves to the in-progress term's leader ---
    const presidentRes = await app.inject({ method: 'GET', url: '/elections/current-president' })
    expect(presidentRes.statusCode, presidentRes.body).toBe(200)
    expect(presidentRes.json().data).toMatchObject({
      electionId: currentTerm.id,
      campaignId: leaderCampaign.id,
      voteCount: 3,
      termTotalVotes: 6,
      isProvisional: true,
    })

    // --- once the term lapses, it lazily settles to CERTIFIED and the
    // same winner is now reported as non-provisional (no gap, no other
    // term exists) ---
    await db.election.update({ where: { id: currentTerm.id }, data: { windowEnd: new Date(Date.now() - 1000) } })

    const afterLapseRes = await app.inject({ method: 'GET', url: '/elections/current-president' })
    expect(afterLapseRes.statusCode, afterLapseRes.body).toBe(200)
    expect(afterLapseRes.json().data).toMatchObject({ campaignId: leaderCampaign.id, isProvisional: false })

    const settledElection = await db.election.findUniqueOrThrow({ where: { id: currentTerm.id } })
    expect(settledElection.status).toBe('CERTIFIED')
    expect(settledElection.resultState).toBe('CERTIFIED')
  })

  it('current president is null when no presidential term has ever been seeded', async () => {
    const res = await app.inject({ method: 'GET', url: '/elections/current-president' })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().data).toBeNull()
  })
})
