import { canEditCandidate, canLaunchCandidate, canReceiveVotes } from '@/domain/entities/candidate/candidate.permissions'
import { canVoteForCampaign } from '@/domain/capabilities/voting/voting.rules'
import type { Candidate } from '@/domain/entities/candidate/candidate.model'

export function resolveCandidateCapabilities(opts: {
  candidate: Candidate
  viewerId: string | undefined
  voteEligible: boolean
}) {
  const isOwner = Boolean(opts.viewerId && opts.candidate.ownerId === opts.viewerId)
  return {
    canEdit: opts.viewerId ? canEditCandidate(opts.candidate, opts.viewerId) : false,
    canLaunch: opts.viewerId ? canLaunchCandidate(opts.candidate, opts.viewerId) : false,
    canVote:
      opts.viewerId && !isOwner
        ? canVoteForCampaign({
            voterId: opts.viewerId,
            campaignOwnerId: opts.candidate.ownerId,
            campaignActive: canReceiveVotes(opts.candidate),
            eligible: opts.voteEligible,
          })
        : false,
    isOwner,
  }
}
