import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { normalizedOptions } from '../services/PollService'

function serialize(question: any) {
  return {
    id: question.id,
    code: question.code,
    version: question.version,
    wording: question.wording,
    answerType: question.answerType,
    options: normalizedOptions(question),
    topicId: question.topicId,
    status: question.status,
    locale: question.locale,
    usageCount: question.usageCount,
  }
}

export async function listQuestions(request: any, reply: any) {
  const limit = normalizeLimit(request.query.limit)
  const cursor = decodeCursor(request.query.cursor)
  const q = request.query.q?.trim()

  const questions = await db.question.findMany({
    where: {
      ...(request.query.topicId ? { topicId: request.query.topicId } : {}),
      ...(request.query.answerType ? { answerType: request.query.answerType } : {}),
      ...(request.query.status ? { status: request.query.status } : {}),
      ...(request.query.locale ? { locale: request.query.locale } : {}),
      ...(q ? { wording: { contains: q, mode: 'insensitive' } } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor.createdAt) } },
              { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  })

  const hasMore = questions.length > limit
  const items = hasMore ? questions.slice(0, limit) : questions
  const last = items[items.length - 1]
  const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

  return reply.send({ data: items.map(serialize), meta: { hasMore, nextCursor } })
}

export async function getQuestion(request: any, reply: any) {
  const question = await db.question.findUnique({ where: { id: request.params.questionId } })
  if (!question) throw { statusCode: 404, message: 'Question not found' }
  return reply.send({ data: serialize(question) })
}
