import { db } from '@project/db'

function toPost(p: {
  id: string
  authorType: string
  campaignId: string | null
  body: string | null
  kind: string
  visibility: string
  editedAt: Date | null
  moderationState: string
  createdAt: Date
  updatedAt: Date
  postMedia: Array<{ mediaId: string }>
  postTopics: Array<{ topicId: string }>
}) {
  return {
    id: p.id,
    authorType: p.authorType,
    campaignId: p.campaignId,
    body: p.body,
    kind: p.kind,
    visibility: p.visibility,
    mediaIds: p.postMedia.map((m) => m.mediaId),
    topicIds: p.postTopics.map((t) => t.topicId),
    editedAt: p.editedAt,
    moderationState: p.moderationState,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

export class PostService {
  async get(postId: string) {
    const post = await db.post.findFirst({
      where: { id: postId, deletedAt: null },
      include: {
        postMedia: { orderBy: { order: 'asc' } },
        postTopics: true,
      },
    })
    if (!post) throw { statusCode: 404, message: 'Post not found' }
    return toPost(post)
  }
}
