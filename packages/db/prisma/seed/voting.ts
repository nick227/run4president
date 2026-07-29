import { db } from '../../src/client'
import type { SeededUser } from './users'
import { SEED_NOW, daysAgo, faker, pickN } from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>
type PartyRow = Awaited<ReturnType<typeof db.party.findFirstOrThrow>>

// 120, not 30 — long enough to cover two full PRESIDENTIAL_TERM_DAYS terms
// back to back (a certified previous term plus the elapsed portion of the
// current one), so both terms' vote tallies are real aggregates of this
// same backlog rather than two independently-fabricated numbers.
const VOTE_HISTORY_DAYS = 120
const POLICY_VERSION = 'v1'
// Placeholder — the developer has explicitly not settled on a real
// presidential term length yet (open product question: fixed term vs.
// something else; overlapping terms were considered and rejected because
// they dilute "one president at a time"). 90 days keeps the demo data
// plausible without pretending this number is final; change freely once
// the real policy is decided.
const PRESIDENTIAL_TERM_DAYS = 90

function periodKeyFor(window: 'DAY' | 'MONTH' | 'YEAR' | 'ALL_TIME', date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  if (window === 'DAY') return `${y}-${m}-${d}`
  if (window === 'MONTH') return `${y}-${m}`
  if (window === 'YEAR') return `${y}`
  return 'ALL'
}

// Generates a real CandidateVote backlog, then derives RankingSnapshot rows
// from actual aggregated counts of those rows — two fabricated numbers that
// could silently contradict each other would be worse than deriving one
// from the other, even in seed data.
export async function seedVotingBacklog(users: SeededUser[], campaigns: CampaignRow[], parties: PartyRow[]) {
  const voters = users.filter((u) => u.role === 'MEMBER')
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')

  // Each active campaign gets a popularity weight so the backlog has real
  // winners and laggards instead of uniform noise.
  const popularity = new Map(activeCampaigns.map((c) => [c.id, faker.number.int({ min: 1, max: 6 })]))

  const voteRows: Array<{
    voterId: string
    campaignId: string
    decision: 'ACCEPTED' | 'REJECTED'
    rejectionReason: string | null
    assuranceTier: 'LOW' | 'STANDARD' | 'ELEVATED' | 'HIGH'
    policyVersion: string
    createdAt: Date
  }> = []

  for (const campaign of activeCampaigns) {
    const weight = popularity.get(campaign.id)!
    for (let dayOffset = VOTE_HISTORY_DAYS; dayOffset >= 0; dayOffset--) {
      const votesToday = faker.number.int({ min: 0, max: weight })
      if (votesToday === 0) continue

      // Distinct voters per day per campaign — keeps the fabricated history
      // internally consistent with the 24h cooldown rule even though
      // nothing enforces it on bulk-inserted rows.
      const dayVoters = pickN(
        voters.filter((v) => v.id !== campaign.ownerId),
        Math.min(votesToday, voters.length),
      )
      for (const voter of dayVoters) {
        const createdAt = daysAgo(dayOffset)
        createdAt.setHours(faker.number.int({ min: 7, max: 22 }), faker.number.int({ min: 0, max: 59 }))
        voteRows.push({
          voterId: voter.id,
          campaignId: campaign.id,
          decision: 'ACCEPTED',
          rejectionReason: null,
          assuranceTier: 'ELEVATED',
          policyVersion: POLICY_VERSION,
          createdAt,
        })
      }
    }
  }

  // A handful of rejected attempts for audit-trail realism — cooldown
  // retries and one suspended-campaign attempt.
  const suspendedCampaign = campaigns.find((c) => c.status === 'SUSPENDED_OWNER')
  for (let i = 0; i < 12; i++) {
    const voter = faker.helpers.arrayElement(voters)
    const campaign = faker.helpers.arrayElement(activeCampaigns)
    voteRows.push({
      voterId: voter.id,
      campaignId: campaign.id,
      decision: 'REJECTED',
      rejectionReason: 'COOLDOWN_ACTIVE',
      assuranceTier: 'ELEVATED',
      policyVersion: POLICY_VERSION,
      createdAt: daysAgo(faker.number.int({ min: 0, max: VOTE_HISTORY_DAYS })),
    })
  }
  if (suspendedCampaign) {
    voteRows.push({
      voterId: faker.helpers.arrayElement(voters).id,
      campaignId: suspendedCampaign.id,
      decision: 'REJECTED',
      rejectionReason: 'CAMPAIGN_NOT_ACTIVE',
      assuranceTier: 'ELEVATED',
      policyVersion: POLICY_VERSION,
      createdAt: daysAgo(2),
    })
  }

  await db.candidateVote.createMany({ data: voteRows })

  // --- derive RankingSnapshot rows from real aggregated counts ---
  let snapshotCount = 0

  async function snapshotWindow(opts: {
    window: 'DAY' | 'MONTH' | 'YEAR' | 'ALL_TIME'
    rangeStart: Date
    rangeEnd: Date
    periodDate: Date
    resultState: 'CERTIFIED' | 'LIVE_PROVISIONAL'
  }) {
    const counts = await db.candidateVote.groupBy({
      by: ['campaignId'],
      where: { decision: 'ACCEPTED', createdAt: { gte: opts.rangeStart, lte: opts.rangeEnd } },
      _count: { _all: true },
    })
    const ranked = counts.filter((c) => c._count._all > 0).sort((a, b) => b._count._all - a._count._all)
    const periodKey = periodKeyFor(opts.window, opts.periodDate)

    for (let i = 0; i < ranked.length; i++) {
      const row = ranked[i]!
      await db.rankingSnapshot.create({
        data: {
          windowType: opts.window,
          periodKey,
          campaignId: row.campaignId,
          rank: i + 1,
          voteCount: row._count._all,
          resultState: opts.resultState,
          methodologyVersion: POLICY_VERSION,
          finalizedAt: opts.resultState === 'CERTIFIED' ? opts.periodDate : null,
          createdAt: opts.periodDate,
        },
      })
      snapshotCount++
    }
  }

  // Daily snapshots for the last 10 days (today is live/provisional, the
  // rest are certified — 06_VOTING_POLLING_AND_ELECTIONS.md "Live rankings
  // and finalized historical snapshots must be visually distinct").
  const now = SEED_NOW
  for (let dayOffset = 9; dayOffset >= 0; dayOffset--) {
    const day = daysAgo(dayOffset)
    const dayStart = new Date(day)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(day)
    dayEnd.setHours(23, 59, 59, 999)
    await snapshotWindow({
      window: 'DAY',
      rangeStart: dayStart,
      rangeEnd: dayEnd,
      periodDate: day,
      resultState: dayOffset === 0 ? 'LIVE_PROVISIONAL' : 'CERTIFIED',
    })
  }

  // Monthly/yearly/all-time — cumulative windows, not per-bucket, matching
  // what a real ranking job would do for "President of the Month/Year/All-Time".
  await snapshotWindow({ window: 'MONTH', rangeStart: daysAgo(30), rangeEnd: now, periodDate: now, resultState: 'LIVE_PROVISIONAL' })
  await snapshotWindow({ window: 'YEAR', rangeStart: daysAgo(365), rangeEnd: now, periodDate: now, resultState: 'LIVE_PROVISIONAL' })
  await snapshotWindow({ window: 'ALL_TIME', rangeStart: new Date(0), rangeEnd: now, periodDate: now, resultState: 'LIVE_PROVISIONAL' })

  console.log(`  ✓ ${voteRows.length} candidate votes, ${snapshotCount} ranking snapshots`)

  // --- one party leadership election ---
  const leadershipParty = parties[0]
  if (leadershipParty) {
    const partyMembers = await db.partyMembership.findMany({ where: { partyId: leadershipParty.id, status: 'ACTIVE' } })
    const candidateCampaigns = activeCampaigns.filter((c) => c.currentPartyId === leadershipParty.id).slice(0, 3)

    const election = await db.election.create({
      data: {
        kind: 'PARTY_LEADERSHIP',
        partyId: leadershipParty.id,
        windowStart: daysAgo(14),
        // In the future relative to SEED_NOW, not daysAgo(0) — an OPEN
        // election whose windowEnd is "now" would immediately settle to
        // CERTIFIED the moment anyone reads it (ElectionService lazily
        // closes any OPEN election past its windowEnd, same "no worker
        // exists" pattern as the River projection), defeating the point of
        // seeding a currently-running election to demo.
        windowEnd: daysAgo(-7),
        status: 'OPEN',
        resultState: 'LIVE_PROVISIONAL',
        methodologyVersion: POLICY_VERSION,
      },
    })

    const electionCandidates = []
    for (const campaign of candidateCampaigns) {
      const ec = await db.electionCandidate.create({
        data: {
          electionId: election.id,
          campaignId: campaign.id,
          eligibilityStatus: 'ELIGIBLE',
          candidacyStatement: faker.lorem.sentences(2),
          acceptedAt: daysAgo(13),
        },
      })
      electionCandidates.push(ec)
    }

    let ballotCount = 0
    if (electionCandidates.length > 0) {
      for (const membership of partyMembers.slice(0, 8)) {
        const ballot = await db.electionBallot.create({
          data: {
            electionId: election.id,
            voterId: membership.userId,
            assuranceTier: 'HIGH',
            policyVersion: POLICY_VERSION,
            createdAt: daysAgo(faker.number.int({ min: 0, max: 12 })),
          },
        })
        const chosen = faker.helpers.arrayElement(electionCandidates)
        await db.electionVote.create({
          data: { ballotId: ballot.id, electionCandidateId: chosen.id },
        })
        ballotCount++
      }
    }
    console.log(`  ✓ 1 party leadership election, ${electionCandidates.length} candidates, ${ballotCount} ballots`)
  }

  // --- presidential terms (PRESIDENTIAL_RANKING) ---
  // No discrete ballot and no admission step for this kind — every user is
  // running for President by default the moment they launch a campaign,
  // so there is no ElectionCandidate roster to seed here at all.
  // ElectionService.getResults derives "who is running in this term"
  // directly from CandidateVote rows within the window (the same table
  // this function just populated above), so a candidate who launches
  // mid-term is automatically included the moment they receive a vote —
  // no separate registration step, matching continuous voting's own
  // no-admission-gate design. Two contiguous terms: a certified previous
  // one and the current in-progress one, both fully covered by the
  // extended VOTE_HISTORY_DAYS backlog so both have real, non-zero
  // tallies.
  const currentTermStart = daysAgo(30)
  const currentTermEnd = daysAgo(30 - PRESIDENTIAL_TERM_DAYS) // in the future — term still in progress
  const previousTermEnd = currentTermStart // contiguous, no gap
  const previousTermStart = daysAgo(30 + PRESIDENTIAL_TERM_DAYS)

  await db.election.create({
    data: {
      kind: 'PRESIDENTIAL_RANKING',
      windowStart: previousTermStart,
      windowEnd: previousTermEnd,
      status: 'CERTIFIED',
      resultState: 'CERTIFIED',
      methodologyVersion: POLICY_VERSION,
    },
  })

  await db.election.create({
    data: {
      kind: 'PRESIDENTIAL_RANKING',
      windowStart: currentTermStart,
      windowEnd: currentTermEnd,
      status: 'OPEN',
      resultState: 'LIVE_PROVISIONAL',
      methodologyVersion: POLICY_VERSION,
    },
  })

  console.log('  ✓ 2 presidential terms (1 certified, 1 in progress) — every campaign runs by default, no roster to seed')
}
