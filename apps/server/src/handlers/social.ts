import { SocialService } from '../services/SocialService'

const social = new SocialService()

export async function listComments(request: any, reply: any) {
  return reply.send(await social.listComments(request.query))
}

export async function createComment(request: any, reply: any) {
  return reply.status(201).send({ data: await social.createComment(request.user.id, request.body) })
}

export async function deleteComment(request: any, reply: any) {
  return reply.send({ data: await social.deleteComment(request.params.commentId, request.user) })
}

export async function listReactions(request: any, reply: any) {
  return reply.send(await social.listReactions(request.query.subjectType, request.query.subjectId))
}

export async function createReaction(request: any, reply: any) {
  return reply.status(201).send({ data: await social.createReaction(request.user.id, request.body) })
}

export async function deleteReaction(request: any, reply: any) {
  return reply.send({ data: await social.deleteReaction(request.params.reactionId, request.user.id) })
}
