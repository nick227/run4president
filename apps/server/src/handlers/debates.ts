import { DebateService } from '../services/DebateService'

const debateService = new DebateService()

function requireCampaignId(request: any) {
  const campaignId = request.user?.campaign?.id
  if (!campaignId) throw { statusCode: 403, message: 'You must have a campaign to do this' }
  return campaignId
}

export async function listDebateChallenges(request: any, reply: any) {
  const result = await debateService.listChallenges(request.query)
  return reply.send(result)
}

export async function createDebateChallenge(request: any, reply: any) {
  const challenge = await debateService.createChallenge(requireCampaignId(request), request.body)
  return reply.status(201).send({ data: challenge })
}

export async function getDebateChallenge(request: any, reply: any) {
  const challenge = await debateService.getChallenge(request.params.challengeId)
  return reply.send({ data: challenge })
}

export async function respondToDebateChallenge(request: any, reply: any) {
  const challenge = await debateService.respondToChallenge(request.params.challengeId, requireCampaignId(request), request.body)
  return reply.send({ data: challenge })
}

export async function listDebates(request: any, reply: any) {
  const result = await debateService.listDebates(request.query)
  return reply.send(result)
}

export async function getDebate(request: any, reply: any) {
  const debate = await debateService.getDebate(request.params.debateId)
  return reply.send({ data: debate })
}

export async function startDebate(request: any, reply: any) {
  const debate = await debateService.startDebate(request.params.debateId, request.user?.campaign?.id)
  return reply.send({ data: debate })
}

export async function pauseDebate(request: any, reply: any) {
  const debate = await debateService.pauseDebate(request.params.debateId, request.user.role)
  return reply.send({ data: debate })
}

export async function completeDebate(request: any, reply: any) {
  const debate = await debateService.completeDebate(request.params.debateId, request.user?.campaign?.id, request.user.role)
  return reply.send({ data: debate })
}

export async function getDebateTranscript(request: any, reply: any) {
  const result = await debateService.getTranscript(request.params.debateId, request.query)
  return reply.send(result)
}
