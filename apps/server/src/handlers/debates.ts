import { DebateService, debateEvents, bufferReaction, debatePresence } from '../services/DebateService'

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
  const challenge = await debateService.createChallenge(
    requireCampaignId(request),
    request.user.id,
    request.body,
  )
  return reply.status(201).send({ data: challenge })
}

export async function getDebateChallenge(request: any, reply: any) {
  const challenge = await debateService.getChallenge(request.params.challengeId)
  return reply.send({ data: challenge })
}

export async function respondToDebateChallenge(request: any, reply: any) {
  const challenge = await debateService.respondToChallenge(
    request.params.challengeId,
    requireCampaignId(request),
    request.user.id,
    request.body,
  )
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
  const debate = await debateService.startDebate(
    request.params.debateId,
    request.user?.campaign?.id,
    request.user.id,
  )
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

export async function cancelDebate(request: any, reply: any) {
  const debate = await debateService.cancelDebate(
    request.params.debateId,
    request.user?.campaign?.id,
    request.user.id,
  )
  return reply.send({ data: debate })
}

export async function getDebateTranscript(request: any, reply: any) {
  const result = await debateService.getTranscript(request.params.debateId, request.query)
  return reply.send(result)
}

export async function sendDebateMessage(request: any, reply: any) {
  const message = await debateService.sendMessage(
    request.params.debateId,
    request.user.id,
    request.user?.campaign?.id,
    request.body
  )
  return reply.status(201).send({ data: message })
}

export async function getDebateEvents(request: any, reply: any) {
  const debateId = request.params.debateId

  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Content-Encoding': 'none',
  })

  reply.raw.write('retry: 5000\n\n')
  reply.raw.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`)

  const currentPresence = Array.from(debatePresence.get(debateId) ?? [])
  reply.raw.write(`data: ${JSON.stringify({ type: 'presence_state', data: currentPresence })}\n\n`)

  const campaignId = request.user?.campaign?.id
  let isParticipant = false
  if (campaignId) {
    try {
      const debate = await debateService.getDebate(debateId)
      isParticipant = debate.participants.some((p: any) => p.campaignId === campaignId && p.status === 'CONFIRMED')
      if (isParticipant) {
        let presenceSet = debatePresence.get(debateId)
        if (!presenceSet) {
          presenceSet = new Set()
          debatePresence.set(debateId, presenceSet)
        }
        presenceSet.add(campaignId)
        debateEvents.emit(`status:${debateId}`, { type: 'presence', campaignId, status: 'online' })
      }
    } catch (e) {}
  }

  const onMessage = (message: any) => {
    reply.raw.write(`data: ${JSON.stringify({ type: 'message', data: message })}\n\n`)
  }

  const onStatusChange = (payload: any) => {
    reply.raw.write(`data: ${JSON.stringify({ type: 'status', data: payload })}\n\n`)
  }

  debateEvents.on(`message:${debateId}`, onMessage)
  debateEvents.on(`status:${debateId}`, onStatusChange)

  await new Promise<void>((resolve) => {
    request.raw.on('close', () => {
      debateEvents.off(`message:${debateId}`, onMessage)
      debateEvents.off(`status:${debateId}`, onStatusChange)

      if (isParticipant && campaignId) {
        const presenceSet = debatePresence.get(debateId)
        if (presenceSet) {
          presenceSet.delete(campaignId)
          if (presenceSet.size === 0) {
            debatePresence.delete(debateId)
          }
        }
        debateEvents.emit(`status:${debateId}`, { type: 'presence', campaignId, status: 'offline' })
      }
      resolve()
    })
  })
}

export async function removeDebateMessage(request: any, reply: any) {
  const message = await debateService.removeMessage(request.params.debateId, request.params.messageId, request.user.role)
  return reply.send({ data: message })
}

export async function muteDebateParticipant(request: any, reply: any) {
  const debate = await debateService.muteParticipant(request.params.debateId, request.params.campaignId, request.user.role)
  return reply.send({ data: debate })
}

export async function unmuteDebateParticipant(request: any, reply: any) {
  const debate = await debateService.unmuteParticipant(request.params.debateId, request.params.campaignId, request.user.role)
  return reply.send({ data: debate })
}

export async function removeDebateParticipant(request: any, reply: any) {
  const debate = await debateService.removeParticipant(request.params.debateId, request.params.campaignId, request.user.role)
  return reply.send({ data: debate })
}

export async function submitDebateReaction(request: any, reply: any) {
  bufferReaction(request.params.debateId, request.body.kind)
  return reply.send({ status: 'ok' })
}

export async function getDebateReports(request: any, reply: any) {
  const reports = await debateService.getDebateReports(request.params.debateId, request.user.role)
  return reply.send(reports)
}

export async function advanceDebateRound(request: any, reply: any) {
  const debate = await debateService.advanceRound(request.params.debateId, request.user.role)
  return reply.send({ data: debate })
}

export async function startDebateRoundTimer(request: any, reply: any) {
  const debate = await debateService.startTimer(
    request.params.debateId,
    request.body.duration,
    request.body.activeSpeakerId,
    request.user.role
  )
  return reply.send({ data: debate })
}

export async function castDebateAudienceVote(request: any, reply: any) {
  const res = await debateService.castVote(request.params.debateId, request.user.id, request.body.campaignId)
  return reply.send(res)
}

export async function getDebateResults(request: any, reply: any) {
  const res = await debateService.getResults(request.params.debateId)
  return reply.send(res)
}



