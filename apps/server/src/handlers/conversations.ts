import { MessagingService } from '../services/MessagingService'

const messagingService = new MessagingService()

export async function listConversations(request: any, reply: any) {
  const result = await messagingService.list(request.user.id, request.query)
  return reply.send(result)
}

export async function createConversation(request: any, reply: any) {
  const conversation = await messagingService.create(request.user.id, request.body)
  return reply.status(201).send({ data: conversation })
}

export async function getConversation(request: any, reply: any) {
  const conversation = await messagingService.get(request.params.conversationId, request.user.id)
  return reply.send({ data: conversation })
}

export async function listMessages(request: any, reply: any) {
  const result = await messagingService.listMessages(request.params.conversationId, request.user.id, request.query)
  return reply.send(result)
}

export async function sendMessage(request: any, reply: any) {
  const message = await messagingService.sendMessage(request.params.conversationId, request.user.id, request.body)
  return reply.status(201).send({ data: message })
}

export async function markConversationRead(request: any, reply: any) {
  const result = await messagingService.markRead(request.params.conversationId, request.user.id, request.body)
  return reply.send(result)
}

export async function blockConversation(request: any, reply: any) {
  const result = await messagingService.block(request.params.conversationId, request.user.id)
  return reply.send(result)
}
