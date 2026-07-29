import { useCreatePost, useDeletePost, useUpdatePost } from '@project/sdk'

export function useCreatePostCommand() {
  return useCreatePost()
}

export function useUpdatePostCommand(postId: string) {
  return useUpdatePost(postId)
}

export function useDeletePostCommand(postId: string) {
  return useDeletePost(postId)
}
