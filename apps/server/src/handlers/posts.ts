import { PostService } from '../services/PostService'

const postService = new PostService()

export async function getPost(request: any, reply: any) {
  const post = await postService.get(request.params.postId)
  return reply.send({ data: post })
}
