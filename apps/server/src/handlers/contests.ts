import { ContestService } from '../services/ContestService'

const service = new ContestService()

export async function listContests(request: any, reply: any) {
  return reply.send(await service.list(request.query, request.user?.id))
}

export async function getContest(request: any, reply: any) {
  return reply.send({ data: await service.get(request.params.contestId, request.user?.id) })
}

export async function createContest(request: any, reply: any) {
  return reply.status(201).send({ data: await service.create(request.user, request.body) })
}

export async function updateContest(request: any, reply: any) {
  return reply.send({ data: await service.update(request.params.contestId, request.user, request.body) })
}

export async function publishContest(request: any, reply: any) {
  return reply.send({ data: await service.publish(request.params.contestId, request.user) })
}

export async function listContestOptions(request: any, reply: any) {
  return reply.send(await service.listOptions(request.params.contestId, request.user?.id))
}

export async function addContestOption(request: any, reply: any) {
  return reply.status(201).send({ data: await service.addOption(request.params.contestId, request.user, request.body) })
}

export async function selfNominateContest(request: any, reply: any) {
  return reply.status(201).send({ data: await service.selfNominate(request.params.contestId, request.user) })
}

export async function updateContestOptionStatus(request: any, reply: any) {
  return reply.send({ data: await service.updateOptionStatus(request.params.contestId, request.params.optionId, request.params.action, request.user, request.body?.reason) })
}

export async function getContestEligibility(request: any, reply: any) {
  return reply.send({ data: await service.getEligibility(request.params.contestId, request.user.id) })
}

export async function castContestBallot(request: any, reply: any) {
  return reply.status(201).send({ data: await service.castBallot(request.params.contestId, request.user.id, request.body) })
}

export async function getContestResults(request: any, reply: any) {
  return reply.send({ data: await service.getResults(request.params.contestId, request.user?.id) })
}

export async function certifyContest(request: any, reply: any) {
  return reply.status(201).send({ data: await service.certify(request.params.contestId, request.user) })
}

export async function listCampaignContestParticipations(request: any, reply: any) {
  return reply.send(await service.campaignParticipations(request.params.campaignId, request.user?.id))
}
