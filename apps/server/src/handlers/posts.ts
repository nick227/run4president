import { PostService } from '../services/PostService'

const postService = new PostService()

export async function getPost(request: any, reply: any) {
  const post = await postService.get(request.params.postId)
  return reply.send({ data: post })
}

export async function createPost(request: any, reply: any) {
  const post = await postService.create(request.user.id, request.body)
  return reply.status(201).send({ data: post })
}

export async function updatePost(request: any, reply: any) {
  const post = await postService.update(request.params.postId, request.user.id, request.body)
  return reply.send({ data: post })
}

export async function deletePost(request: any, reply: any) {
  const result = await postService.delete(request.params.postId, request.user.id)
  return reply.send({ data: result })
}
