import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'

const POLICY_VERSION = 'v1'

// 06_VOTING_POLLING_AND_ELECTIONS.md "Eligibility tiers": "High assurance —
// binding party leadership elections or platform-certified contests." V1
// has no real trust/risk engine (same placeholder pattern as
// VotingService's V1_ASSURANCE_TIER) — every authenticated ballot gets the
// tier this election kind requires; replace with a real trust service
// before launch.
const V1_ASSURANCE_TIER = 'HIGH' as const

function toElection(e: any) {
  return {
    id: e.id,
    kind: e.kind,
    partyId: e.partyId,
    windowStart: e.windowStart,
    windowEnd: e.windowEnd,
    status: e.status,
    resultState: e.resultState,
    methodologyVersion: e.methodologyVersion,
    version: e.version,
  }
}

function toCandidate(c: any) {
  return {
    id: c.id,
    electionId: c.electionId,
    campaignId: c.campaignId,
    eligibilityStatus: c.eligibilityStatus,
    ballotOrder: c.ballotOrder,
    candidacyStatement: c.candidacyStatement,
    acceptedAt: c.acceptedAt,
    removedAt: c.removedAt,
  }
}

function toBallot(b: any) {
  return {
    id: b.id,
    electionId: b.electionId,
    voterId: b.voterId,
    assuranceTier: b.assuranceTier,
    policyVersion: b.policyVersion,
    createdAt: b.createdAt,
  }
}

export class ElectionService {
  // No worker/cron exists to flip an election's status the moment its term
  // ends (same "no background job yet" gap as the River projection) — so
  // correctness is enforced lazily on read instead: any OPEN election whose
  // windowEnd has passed gets settled here first. V1 has no separate
  // certification-review step, so settling goes straight to CERTIFIED
  // rather than pausing at CLOSED — a real review workflow is future work.
  private async _settleExpiredElections() {
    await db.election.updateMany({
      where: { status: 'OPEN', windowEnd: { lte: new Date() } },
      data: { status: 'CERTIFIED', resultState: 'CERTIFIED' },
    })
  }

  async list(opts: { cursor?: string; limit?: number; kind?: string; partyId?: string; status?: string }) {
    await this._settleExpiredElections()
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const elections = await db.election.findMany({
      where: {
        ...(opts.kind ? { kind: opts.kind as any } : {}),
        ...(opts.partyId ? { partyId: opts.partyId } : {}),
        ...(opts.status ? { status: opts.status as any } : {}),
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
    })

    const hasMore = elections.length > limit
    const items = hasMore ? elections.slice(0, limit) : elections
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toElection), meta: { hasMore, nextCursor } }
  }

  async get(electionId: string) {
    await this._settleExpiredElections()
    const election = await db.election.findUnique({ where: { id: electionId } })
    if (!election) throw { statusCode: 404, message: 'Election not found' }
    return toElection(election)
  }

  async listCandidates(electionId: string) {
    const election = await db.election.findUnique({ where: { id: electionId }, select: { id: true } })
    if (!election) throw { statusCode: 404, message: 'Election not found' }

    const candidates = await db.electionCandidate.findMany({
      where: { electionId },
      orderBy: [{ ballotOrder: 'asc' }, { createdAt: 'asc' }],
    })
    return { data: candidates.map(toCandidate) }
  }

  async castBallot(electionId: string, voterId: string, input: { electionCandidateIds: string[] }) {
    const election = await db.election.findUnique({ where: { id: electionId } })
    if (!election) throw { statusCode: 404, message: 'Election not found' }
    if (election.status !== 'OPEN') throw { statusCode: 409, message: 'Election is not open for voting' }

    const uniqueIds = new Set(input.electionCandidateIds)
    if (uniqueIds.size !== input.electionCandidateIds.length) {
      throw { statusCode: 400, message: 'electionCandidateIds must not contain duplicates' }
    }

    // Party membership cutoff / candidate nomination / quorum / tie
    // resolution etc. (06_VOTING_POLLING_AND_ELECTIONS.md "Party
    // elections") are per-election policy this V1 doesn't model yet
    // (rulesJson exists on Election for it, unused so far) — the one
    // invariant enforced here is the one the domain model actually commits
    // to structurally: a party-scoped election can only be voted on by an
    // active member of that party.
    if (election.partyId) {
      const membership = await db.partyMembership.findFirst({
        where: { partyId: election.partyId, userId: voterId, status: 'ACTIVE' },
      })
      if (!membership) throw { statusCode: 403, message: 'Only active party members may vote in this election' }
    }

    const existingBallot = await db.electionBallot.findUnique({
      where: { electionId_voterId: { electionId, voterId } },
    })
    if (existingBallot) throw { statusCode: 409, message: 'A ballot has already been cast for this election' }

    const candidates = await db.electionCandidate.findMany({
      where: { electionId, id: { in: input.electionCandidateIds } },
    })
    if (candidates.length !== uniqueIds.size) {
      throw { statusCode: 400, message: 'One or more electionCandidateIds do not belong to this election' }
    }
    const ineligible = candidates.find((c) => c.eligibilityStatus !== 'ELIGIBLE')
    if (ineligible) throw { statusCode: 409, message: 'One or more candidates are not eligible to receive votes' }

    try {
      const ballot = await db.$transaction(async (tx) => {
        const created = await tx.electionBallot.create({
          data: { electionId, voterId, assuranceTier: V1_ASSURANCE_TIER, policyVersion: POLICY_VERSION },
        })
        await tx.electionVote.createMany({
          data: input.electionCandidateIds.map((electionCandidateId) => ({
            ballotId: created.id,
            electionCandidateId,
          })),
        })
        return created
      })
      return toBallot(ballot)
    } catch (err: any) {
      if (err?.code === 'P2002') throw { statusCode: 409, message: 'A ballot has already been cast for this election' }
      throw err
    }
  }

  // Ranked tally + winner. PARTY_LEADERSHIP has a real nomination step and
  // a discrete one-ballot-per-voter mechanism (ElectionCandidate admits a
  // campaign to the ballot; ElectionVote is the tally), so its participant
  // list is exactly whoever was admitted.
  //
  // PRESIDENTIAL_RANKING has neither. Every user is running for President
  // by default the moment they launch a campaign — there is no admission
  // step, and continuous voting has never gated on one (see
  // VotingService). A presidential term is just a bounded window over that
  // same CandidateVote stream, so "who is running in this term" is
  // whoever received at least one vote inside [windowStart, min(windowEnd,
  // now)) — derived directly, never from a pre-admitted roster. Earlier
  // drafts admitted every ACTIVE campaign to an ElectionCandidate row at
  // term start, mirroring PARTY_LEADERSHIP's pattern; that meant a
  // candidate who launched mid-term had no admission row and their votes
  // silently didn't count toward the term. Fixed by dropping
  // ElectionCandidate from this path entirely — prisma/seed/voting.ts no
  // longer creates those rows for presidential terms either.
  async getResults(electionId: string) {
    await this._settleExpiredElections()
    const election = await db.election.findUnique({ where: { id: electionId } })
    if (!election) throw { statusCode: 404, message: 'Election not found' }

    let ranked: Array<{ electionCandidateId: string; campaignId: string; voteCount: number }>

    if (election.kind === 'PARTY_LEADERSHIP') {
      const candidates = await db.electionCandidate.findMany({ where: { electionId } })
      const tallies = await db.electionVote.groupBy({
        by: ['electionCandidateId'],
        where: { electionCandidateId: { in: candidates.map((c) => c.id) } },
        _count: { _all: true },
      })
      const byCandidateId = new Map(tallies.map((t) => [t.electionCandidateId, t._count._all]))
      ranked = candidates.map((c) => ({ electionCandidateId: c.id, campaignId: c.campaignId, voteCount: byCandidateId.get(c.id) ?? 0 }))
    } else {
      const tallies = await db.candidateVote.groupBy({
        by: ['campaignId'],
        where: {
          decision: 'ACCEPTED',
          createdAt: { gte: election.windowStart, lt: election.windowEnd < new Date() ? election.windowEnd : new Date() },
        },
        _count: { _all: true },
      })
      // electionCandidateId reuses campaignId here — there is no real
      // ElectionCandidate row to point at for this kind, by design.
      ranked = tallies.map((t) => ({ electionCandidateId: t.campaignId, campaignId: t.campaignId, voteCount: t._count._all }))
    }

    ranked.sort((a, b) => b.voteCount - a.voteCount)
    const withRank = ranked.map((c, i) => ({ ...c, rank: i + 1 }))

    return {
      electionId,
      resultState: election.resultState,
      methodologyVersion: election.methodologyVersion,
      candidates: withRank,
      generatedAt: new Date(),
    }
  }

  // See paths/elections.yaml#/currentPresident for the "in-progress term,
  // else most recently certified term" fallback rationale.
  async getCurrentPresident() {
    await this._settleExpiredElections()
    const now = new Date()

    let election = await db.election.findFirst({
      where: { kind: 'PRESIDENTIAL_RANKING', status: 'OPEN', windowStart: { lte: now }, windowEnd: { gt: now } },
      orderBy: { windowStart: 'desc' },
    })
    let isProvisional = true

    if (!election) {
      election = await db.election.findFirst({
        where: { kind: 'PRESIDENTIAL_RANKING', status: 'CERTIFIED' },
        orderBy: { windowEnd: 'desc' },
      })
      isProvisional = false
    }
    if (!election) return null

    const results = await this.getResults(election.id)
    const winner = results.candidates[0]
    if (!winner || winner.voteCount === 0) return null

    return {
      electionId: election.id,
      campaignId: winner.campaignId,
      termStart: election.windowStart,
      termEnd: election.windowEnd,
      voteCount: winner.voteCount,
      isProvisional,
    }
  }
}
