import { VotingService } from '../services/VotingService'

const votingService = new VotingService()

export async function castCandidateVote(request: any, reply: any) {
  const vote = await votingService.castVote(request.user.id, request.params.campaignId, request.body?.requestId)
  return reply.status(201).send({ data: vote })
}

export async function getVoteEligibility(request: any, reply: any) {
  const eligibility = await votingService.getEligibility(request.user.id, request.params.campaignId)
  return reply.send({ data: eligibility })
}
