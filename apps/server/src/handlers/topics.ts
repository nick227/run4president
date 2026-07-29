import { db } from '@project/db'

function serialize(topic: any) {
  return {
    id: topic.id,
    slug: topic.slug,
    name: topic.name,
    description: topic.description,
    parentId: topic.parentId,
  }
}

export async function listTopics(request: any, reply: any) {
  const q = request.query.q?.trim()
  const topics = await db.topic.findMany({
    where: {
      ...(request.query.parentId ? { parentId: request.query.parentId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
  })
  return reply.send({ data: topics.map(serialize) })
}

export async function getTopic(request: any, reply: any) {
  const topic = await db.topic.findUnique({ where: { id: request.params.topicId } })
  if (!topic) throw { statusCode: 404, message: 'Topic not found' }
  return reply.send({ data: serialize(topic) })
}
