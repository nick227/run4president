import { db } from '@project/db'

// Configurable by policy version per 06_VOTING_POLLING_AND_ELECTIONS.md
// "The cooldown is configurable by policy version." V1 hardcodes it; a
// later phase should move this to a Policy table keyed by POLICY_VERSION
// so historical votes can still be interpreted against the version they
// were accepted under.
const POLICY_VERSION = 'v1'
const COOLDOWN_MS = 24 * 60 * 60 * 1000

// V1 has no real trust/risk engine — every authenticated, verified vote
// gets the tier continuous presidential votes require (06 doc "Eligibility
// tiers": "Elevated assurance — continuous presidential votes"). This is a
// deliberate placeholder, not a real risk decision; replace with an actual
// trust service before launch per 06_VOTING_POLLING_AND_ELECTIONS.md
// "Trust and Sybil resistance".
const V1_ASSURANCE_TIER = 'ELEVATED' as const

function nextEligibleFrom(acceptedAt: Date) {
  return new Date(acceptedAt.getTime() + COOLDOWN_MS)
}

export class VotingService {
  async getEligibility(voterId: string, campaignId: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { status: true } })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }

    const lastAccepted = await db.candidateVote.findFirst({
      where: { voterId, campaignId, decision: 'ACCEPTED' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    })

    if (campaign.status !== 'ACTIVE') {
      return { campaignId, canVoteNow: false, nextEligibleAt: null, cooldownSeconds: null }
    }

    if (!lastAccepted) {
      return { campaignId, canVoteNow: true, nextEligibleAt: null, cooldownSeconds: null }
    }

    const nextEligibleAt = nextEligibleFrom(lastAccepted.createdAt)
    const canVoteNow = Date.now() >= nextEligibleAt.getTime()
    return {
      campaignId,
      canVoteNow,
      nextEligibleAt: canVoteNow ? null : nextEligibleAt,
      cooldownSeconds: canVoteNow ? null : Math.ceil((nextEligibleAt.getTime() - Date.now()) / 1000),
    }
  }

  async castVote(voterId: string, campaignId: string, requestId?: string) {
    if (requestId) {
      const existing = await db.candidateVote.findUnique({ where: { requestId } })
      if (existing) return this._toResponse(existing)
    }

    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { status: true } })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }

    return db.$transaction(async (tx) => {
      // Serialize concurrent vote attempts for this exact (voter, campaign)
      // pair so two simultaneous requests can't both read "no vote in the
      // cooldown window" and both insert an ACCEPTED row — the exit
      // criterion in 09_DELIVERY_PLAN_AND_QUALITY_GATES.md Phase 3
      // ("concurrency tests prove no duplicate acceptance inside cooldown")
      // requires more than an app-level check-then-insert.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${voterId} || ':' || ${campaignId}))`

      if (campaign.status !== 'ACTIVE') {
        const rejected = await tx.candidateVote.create({
          data: {
            voterId,
            campaignId,
            requestId,
            decision: 'REJECTED',
            rejectionReason: 'CAMPAIGN_NOT_ACTIVE',
            assuranceTier: V1_ASSURANCE_TIER,
            policyVersion: POLICY_VERSION,
          },
        })
        void rejected
        throw { statusCode: 403, message: 'Campaign is not accepting votes', code: 'ELIGIBILITY_FAILED' }
      }

      const lastAccepted = await tx.candidateVote.findFirst({
        where: { voterId, campaignId, decision: 'ACCEPTED' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      })

      if (lastAccepted) {
        const nextEligibleAt = nextEligibleFrom(lastAccepted.createdAt)
        if (Date.now() < nextEligibleAt.getTime()) {
          await tx.candidateVote.create({
            data: {
              voterId,
              campaignId,
              requestId,
              decision: 'REJECTED',
              rejectionReason: 'COOLDOWN_ACTIVE',
              assuranceTier: V1_ASSURANCE_TIER,
              policyVersion: POLICY_VERSION,
            },
          })
          // nextEligibleAt is deliberately not attached here — ErrorResponse
          // only carries {error, code}; the client already has
          // getVoteEligibility for the precise timestamp.
          throw { statusCode: 429, message: 'Cooldown active', code: 'COOLDOWN_ACTIVE' }
        }
      }

      const accepted = await tx.candidateVote.create({
        data: {
          voterId,
          campaignId,
          requestId,
          decision: 'ACCEPTED',
          assuranceTier: V1_ASSURANCE_TIER,
          policyVersion: POLICY_VERSION,
        },
      })
      return this._toResponse(accepted)
    })
  }

  private _toResponse(vote: any) {
    const nextEligibleAt = vote.decision === 'ACCEPTED' ? nextEligibleFrom(vote.createdAt) : null
    return {
      id: vote.id,
      voterId: vote.voterId,
      campaignId: vote.campaignId,
      decision: vote.decision,
      rejectionReason: vote.rejectionReason,
      assuranceTier: vote.assuranceTier,
      policyVersion: vote.policyVersion,
      createdAt: vote.createdAt,
      nextEligibleAt,
      cooldownSeconds: nextEligibleAt ? Math.ceil((nextEligibleAt.getTime() - Date.now()) / 1000) : null,
    }
  }
}
