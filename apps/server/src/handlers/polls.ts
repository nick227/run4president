import { PollService } from '../services/PollService'

const pollService = new PollService()

export async function listPolls(request: any, reply: any) {
  const result = await pollService.list(request.query, request.user?.id)
  return reply.send(result)
}

export async function createPoll(request: any, reply: any) {
  const poll = await pollService.create(request.user.id, request.body)
  return reply.status(201).send({ data: poll })
}

export async function getPoll(request: any, reply: any) {
  const poll = await pollService.get(request.params.pollId, request.user?.id)
  return reply.send({ data: poll })
}

export async function getPollBySlug(request: any, reply: any) {
  const poll = await pollService.getBySlug(request.params.slug, request.user?.id)
  return reply.send({ data: poll })
}

export async function updatePoll(request: any, reply: any) {
  const poll = await pollService.update(request.user.id, request.params.pollId, request.body)
  return reply.send({ data: poll })
}

export async function publishPoll(request: any, reply: any) {
  const poll = await pollService.publish(request.user.id, request.params.pollId)
  return reply.send({ data: poll })
}

export async function unpublishPoll(request: any, reply: any) {
  const poll = await pollService.unpublish(request.user.id, request.params.pollId)
  return reply.send({ data: poll })
}

export async function closePoll(request: any, reply: any) {
  const poll = await pollService.close(request.user.id, request.params.pollId)
  return reply.send({ data: poll })
}

export async function getPollResults(request: any, reply: any) {
  const results = await pollService.getResults(request.params.pollId, request.user?.id)
  return reply.send({ data: results })
}

export async function startPollResponse(request: any, reply: any) {
  const response = await pollService.startResponse(request.params.pollId, request.user.id, request.body?.requestId)
  return reply.status(201).send({ data: response })
}

export async function getMyPollResponse(request: any, reply: any) {
  // data is nullable on 200 — "no response started yet" is a normal state,
  // not a 404. 404 is reserved for the poll itself not existing.
  const response = await pollService.getMyResponse(request.params.pollId, request.user.id)
  return reply.send({ data: response })
}

export async function submitPollAnswer(request: any, reply: any) {
  const answer = await pollService.submitAnswer(
    request.params.pollId,
    request.params.responseId,
    request.query.pollQuestionId,
    request.user.id,
    request.body,
  )
  return reply.status(201).send({ data: answer })
}

export async function completePollResponse(request: any, reply: any) {
  const response = await pollService.completeResponse(request.params.pollId, request.params.responseId, request.user.id)
  return reply.send({ data: response })
}

export async function voteInlinePoll(request: any, reply: any) {
  const result = await pollService.voteInline(request.params.pollId, request.user.id, request.body)
  return reply.send({ data: result })
}
