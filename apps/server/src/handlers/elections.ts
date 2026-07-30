import { ElectionService } from '../services/ElectionService'

const electionService = new ElectionService()

export async function listElections(request: any, reply: any) {
  const result = await electionService.list(request.query, request.user?.id)
  return reply.send(result)
}

export async function getElection(request: any, reply: any) {
  const election = await electionService.get(request.params.electionId, request.user?.id)
  return reply.send({ data: election })
}

export async function listElectionCandidates(request: any, reply: any) {
  const result = await electionService.listCandidates(request.params.electionId)
  return reply.send(result)
}

export async function castElectionBallot(request: any, reply: any) {
  const ballot = await electionService.castBallot(request.params.electionId, request.user.id, request.body)
  return reply.status(201).send({ data: ballot })
}

export async function getElectionResults(request: any, reply: any) {
  const results = await electionService.getResults(request.params.electionId, request.user?.id)
  return reply.send({ data: results })
}

export async function getCurrentPresident(request: any, reply: any) {
  const president = await electionService.getCurrentPresident()
  return reply.send({ data: president })
}
