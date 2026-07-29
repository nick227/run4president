import { PartyService } from '../services/PartyService'

const partyService = new PartyService()

export async function listParties(request: any, reply: any) {
  const result = await partyService.list(request.query)
  return reply.send(result)
}

export async function createParty(request: any, reply: any) {
  const party = await partyService.create(request.user.id, request.body)
  return reply.status(201).send({ data: party })
}

export async function getParty(request: any, reply: any) {
  const party = await partyService.get(request.params.partyId)
  return reply.send({ data: party })
}

export async function updateParty(request: any, reply: any) {
  const party = await partyService.update(request.params.partyId, request.user.id, request.body)
  return reply.send({ data: party })
}

export async function listPartyMemberships(request: any, reply: any) {
  const result = await partyService.listMemberships(request.params.partyId, request.query)
  return reply.send(result)
}

export async function joinParty(request: any, reply: any) {
  const membership = await partyService.join(request.params.partyId, request.user.id)
  return reply.status(201).send({ data: membership })
}

export async function leaveParty(request: any, reply: any) {
  const result = await partyService.leave(request.params.partyId, request.user.id)
  return reply.send(result)
}

export async function updatePartyMembership(request: any, reply: any) {
  const membership = await partyService.updateMembership(
    request.params.partyId,
    request.params.userId,
    request.user.id,
    request.body,
  )
  return reply.send({ data: membership })
}
