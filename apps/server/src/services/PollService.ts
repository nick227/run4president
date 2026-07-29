import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { appendRiverDomainEvent } from './DomainEventService'

function toPoll(p: any) {
  return {
    id: p.id,
    slug: p.slug ?? null,
    ownerType: p.ownerType,
    ownerCampaignId: p.ownerCampaignId,
    ownerPartyId: p.ownerPartyId,
    debateId: p.debateId,
    purpose: p.purpose,
    audience: p.audience,
    visibility: p.visibility,
    identityDisclosure: p.identityDisclosure,
    startAt: p.startAt,
    endAt: p.endAt,
    allowPartialCompletion: p.allowPartialCompletion,
    allowRevision: p.allowRevision,
    resultVisibility: p.resultVisibility,
    methodologyVersion: p.methodologyVersion,
    status: p.status,
    version: p.version,
    questions: (p.pollQuestions ?? []).map(toPollQuestion),
  }
}

function toPollQuestion(pq: any) {
  const q = pq.questionVersion
  const optionsRaw = q?.optionsJson
  const options = Array.isArray(optionsRaw)
    ? optionsRaw.map((o: { value?: string; label?: string }) => ({
        value: String(o.value ?? ''),
        label: String(o.label ?? o.value ?? ''),
      }))
    : null
  return {
    id: pq.id,
    pollId: pq.pollId,
    questionVersionId: pq.questionVersionId,
    order: pq.order,
    question: q
      ? {
          id: q.id,
          code: q.code,
          version: q.version,
          wording: q.wording,
          answerType: q.answerType,
          options,
          status: q.status,
          locale: q.locale,
        }
      : null,
  }
}

function toPollResponse(r: any) {
  return {
    id: r.id,
    pollId: r.pollId,
    respondentId: r.respondentId,
    policyVersion: r.policyVersion,
    status: r.status,
    startedAt: r.startedAt,
    completedAt: r.completedAt,
    answers: (r.answers ?? []).map(toPollAnswer),
  }
}

function toPollAnswer(a: any) {
  return {
    id: a.id,
    pollResponseId: a.pollResponseId,
    pollQuestionId: a.pollQuestionId,
    revision: a.revision,
    valueJson: a.valueJson,
    isCurrent: a.isCurrent,
    createdAt: a.createdAt,
  }
}

const POLL_INCLUDE = { pollQuestions: { include: { questionVersion: true }, orderBy: { order: 'asc' as const } } }

export class PollService {
  async list(opts: { cursor?: string; limit?: number; ownerCampaignId?: string; ownerPartyId?: string; status?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const polls = await db.poll.findMany({
      where: {
        ...(opts.ownerCampaignId ? { ownerCampaignId: opts.ownerCampaignId } : {}),
        ...(opts.ownerPartyId ? { ownerPartyId: opts.ownerPartyId } : {}),
        ...(opts.status ? { status: opts.status as any } : {}),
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
      include: POLL_INCLUDE,
    })

    const hasMore = polls.length > limit
    const items = hasMore ? polls.slice(0, limit) : polls
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toPoll), meta: { hasMore, nextCursor } }
  }

  async create(
    userId: string,
    input: {
      ownerType: 'PLATFORM' | 'CAMPAIGN' | 'PARTY'
      ownerCampaignId?: string
      ownerPartyId?: string
      purpose?: string
      slug?: string
      audience?: string
      identityDisclosure?: string
      allowPartialCompletion?: boolean
      allowRevision?: boolean
      resultVisibility?: string
      startAt?: string
      endAt?: string
      questions: { questionVersionId: string; order: number; config?: object }[]
    },
  ) {
    const actor = await db.user.findUnique({ where: { id: userId }, select: { role: true, campaign: { select: { id: true } } } })

    if (input.ownerType === 'PLATFORM' && actor?.role !== 'ADMIN' && actor?.role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only platform staff may create a platform poll' }
    }
    if (input.slug && actor?.role !== 'ADMIN' && actor?.role !== 'MODERATOR') {
      throw { statusCode: 403, message: 'Only platform staff may assign a poll slug' }
    }
    if (input.ownerType === 'CAMPAIGN') {
      if (!input.ownerCampaignId || input.ownerCampaignId !== actor?.campaign?.id) {
        throw { statusCode: 403, message: 'ownerCampaignId must be your own campaign' }
      }
    }
    if (input.ownerType === 'PARTY') {
      // Party leadership check isn't available yet (parties module lands
      // in a later phase) — require platform staff as a safe stand-in
      // rather than allowing any authenticated user to create polls on
      // behalf of a party.
      if (actor?.role !== 'ADMIN' && actor?.role !== 'MODERATOR') {
        throw { statusCode: 403, message: 'Party-owned poll creation requires platform staff until party leadership checks land' }
      }
      if (!input.ownerPartyId) throw { statusCode: 400, message: 'ownerPartyId is required for ownerType PARTY' }
    }

    if (input.questions.length === 0) throw { statusCode: 400, message: 'A poll needs at least one question' }
    const questionIds = input.questions.map((q) => q.questionVersionId)
    const found = await db.question.findMany({ where: { id: { in: questionIds } }, select: { id: true } })
    if (found.length !== new Set(questionIds).size) {
      throw { statusCode: 400, message: 'One or more questionVersionId values do not exist' }
    }

    const poll = await db.poll.create({
      data: {
        ownerType: input.ownerType,
        ownerCampaignId: input.ownerType === 'CAMPAIGN' ? input.ownerCampaignId : undefined,
        ownerPartyId: input.ownerType === 'PARTY' ? input.ownerPartyId : undefined,
        purpose: input.purpose,
        slug: input.slug || undefined,
        audience: (input.audience as any) ?? 'PUBLIC',
        identityDisclosure: (input.identityDisclosure as any) ?? 'PRIVATE_TO_PLATFORM',
        allowPartialCompletion: input.allowPartialCompletion ?? true,
        allowRevision: input.allowRevision ?? false,
        resultVisibility: (input.resultVisibility as any) ?? 'ON_CLOSE',
        startAt: input.startAt ? new Date(input.startAt) : undefined,
        endAt: input.endAt ? new Date(input.endAt) : undefined,
        pollQuestions: {
          create: input.questions.map((q) => ({
            questionVersionId: q.questionVersionId,
            order: q.order,
            configJson: q.config ?? undefined,
          })),
        },
      },
      include: POLL_INCLUDE,
    })
    return toPoll(poll)
  }

  async get(pollId: string) {
    const poll = await db.poll.findUnique({ where: { id: pollId }, include: POLL_INCLUDE })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    return toPoll(poll)
  }

  async getBySlug(slug: string) {
    const poll = await db.poll.findUnique({ where: { slug }, include: POLL_INCLUDE })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    return toPoll(poll)
  }

  async update(
    pollId: string,
    input: { version: number; purpose?: string; audience?: string; startAt?: string; endAt?: string },
  ) {
    const { version, startAt, endAt, audience, ...rest } = input
    const result = await db.poll.updateMany({
      where: { id: pollId, version },
      data: {
        ...rest,
        ...(audience !== undefined ? { audience: audience as any } : {}),
        ...(startAt !== undefined ? { startAt: new Date(startAt) } : {}),
        ...(endAt !== undefined ? { endAt: new Date(endAt) } : {}),
        version: { increment: 1 },
      },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Poll was modified by another request — refetch and retry' }
    return this.get(pollId)
  }

  async publish(pollId: string) {
    const poll = await db.poll.findUnique({ where: { id: pollId }, select: { status: true, startAt: true } })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    if (poll.status !== 'DRAFT') throw { statusCode: 409, message: 'Only a draft poll can be published' }

    const nextStatus = poll.startAt && poll.startAt.getTime() > Date.now() ? 'SCHEDULED' : 'ACTIVE'
    const published = await db.$transaction(async (tx) => {
      const updated = await tx.poll.update({
        where: { id: pollId },
        data: { status: nextStatus, version: { increment: 1 } },
        include: POLL_INCLUDE,
      })
      if (updated.visibility === 'PUBLIC' || updated.visibility === 'AUTHENTICATED') {
        await appendRiverDomainEvent(tx, {
          eventType: 'PollPublished',
          entityType: 'Poll',
          entityId: updated.id,
          entityVersion: updated.version,
          river: {
            dedupeKey: `poll:${updated.id}:published`,
            sourceEntityType: 'Poll',
            creatorType: updated.ownerCampaignId ? 'CAMPAIGN' : 'SYSTEM',
            creatorCampaignId: updated.ownerCampaignId,
            partyId: updated.ownerPartyId,
            publishedAt: new Date().toISOString(),
            visibility: updated.visibility,
            renderKind: 'poll_published',
            renderPayload: {
              creatorDisplayName: updated.ownerType === 'PLATFORM' ? 'Platform poll' : null,
              title: updated.purpose ?? 'A new poll is open',
              excerpt: `${updated.pollQuestions.length} question${updated.pollQuestions.length === 1 ? '' : 's'}`,
            },
          },
        })
      }
      return updated
    })
    return toPoll(published)
  }

  async close(pollId: string) {
    const closed = await db.$transaction(async (tx) => {
      const result = await tx.poll.updateMany({
        where: { id: pollId, status: { in: ['ACTIVE', 'SCHEDULED'] } },
        data: { status: 'CLOSED', version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only an active or scheduled poll can be closed' }
      const updated = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
      if (updated.visibility === 'PUBLIC' || updated.visibility === 'AUTHENTICATED') {
        await appendRiverDomainEvent(tx, {
          eventType: 'PollClosed',
          entityType: 'Poll',
          entityId: updated.id,
          entityVersion: updated.version,
          river: {
            dedupeKey: `poll:${updated.id}:results`,
            sourceEntityType: 'Poll',
            creatorType: updated.ownerCampaignId ? 'CAMPAIGN' : 'SYSTEM',
            creatorCampaignId: updated.ownerCampaignId,
            partyId: updated.ownerPartyId,
            publishedAt: new Date().toISOString(),
            visibility: updated.visibility,
            renderKind: 'poll_results',
            renderPayload: {
              creatorDisplayName: updated.ownerType === 'PLATFORM' ? 'Platform poll' : null,
              title: updated.purpose ?? 'Poll results are available',
              excerpt: 'This poll is now closed.',
            },
          },
        })
      }
      return updated
    })
    return toPoll(closed)
  }

  async getResults(pollId: string) {
    const poll = await db.poll.findUnique({
      where: { id: pollId },
      include: { pollQuestions: { orderBy: { order: 'asc' } } },
    })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    if (poll.status === 'DRAFT') throw { statusCode: 403, message: 'Results are not available before the poll is published' }

    const visible =
      poll.resultVisibility === 'LIVE'
        ? true
        : poll.resultVisibility === 'ON_CLOSE'
          ? poll.status === 'CLOSED' || poll.status === 'ARCHIVED'
          : Boolean(poll.resultVisibleAt && poll.resultVisibleAt.getTime() <= Date.now())
    if (!visible) throw { statusCode: 403, message: 'Results are not yet visible for this poll' }

    const questions = await Promise.all(
      poll.pollQuestions.map(async (pq) => {
        const answers = await db.pollAnswer.findMany({
          where: { pollQuestionId: pq.id, isCurrent: true },
          select: { valueJson: true },
        })
        const tally: Record<string, number> = {}
        for (const a of answers) {
          const key = JSON.stringify(a.valueJson)
          tally[key] = (tally[key] ?? 0) + 1
        }
        return { pollQuestionId: pq.id, tally }
      }),
    )

    const sampleSize = await db.pollResponse.count({ where: { pollId, status: 'COMPLETED' } })

    return {
      pollId,
      resultState: 'LIVE_PROVISIONAL' as const,
      methodologyVersion: poll.methodologyVersion,
      sampleSize,
      questions,
      generatedAt: new Date(),
    }
  }

  async startResponse(pollId: string, respondentId: string, requestId?: string) {
    const poll = await db.poll.findUnique({ where: { id: pollId }, select: { status: true } })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    if (poll.status !== 'ACTIVE') throw { statusCode: 403, message: 'Poll is not currently accepting responses' }

    const response = await db.pollResponse.upsert({
      where: { pollId_respondentId: { pollId, respondentId } },
      create: { pollId, respondentId, requestId },
      update: {},
      include: { answers: true },
    })
    return toPollResponse(response)
  }

  async getMyResponse(pollId: string, respondentId: string) {
    const poll = await db.poll.findUnique({ where: { id: pollId }, select: { id: true } })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }

    const response = await db.pollResponse.findUnique({
      where: { pollId_respondentId: { pollId, respondentId } },
      include: { answers: { orderBy: [{ pollQuestionId: 'asc' }, { revision: 'asc' }] } },
    })
    return response ? toPollResponse(response) : null
  }

  async submitAnswer(
    pollId: string,
    responseId: string,
    pollQuestionId: string,
    callerId: string,
    input: { valueJson: unknown; requestId?: string },
  ) {
    if (input.requestId) {
      const existing = await db.pollAnswer.findUnique({ where: { requestId: input.requestId } })
      if (existing) return toPollAnswer(existing)
    }

    const [response, question, poll] = await Promise.all([
      db.pollResponse.findUnique({ where: { id: responseId } }),
      db.pollQuestion.findUnique({ where: { id: pollQuestionId } }),
      db.poll.findUnique({ where: { id: pollId }, select: { status: true, allowRevision: true } }),
    ])
    if (!response || response.pollId !== pollId) throw { statusCode: 404, message: 'Poll response not found' }
    if (response.respondentId !== callerId) throw { statusCode: 403, message: 'Not your poll response' }
    if (!question || question.pollId !== pollId) throw { statusCode: 404, message: 'Poll question not found' }
    if (!poll || poll.status !== 'ACTIVE') throw { statusCode: 409, message: 'Poll is not currently accepting answers' }

    return db.$transaction(async (tx) => {
      const current = await tx.pollAnswer.findFirst({
        where: { pollResponseId: responseId, pollQuestionId, isCurrent: true },
      })

      if (current && !poll.allowRevision) {
        throw { statusCode: 409, message: 'This poll does not allow revising an answer' }
      }

      if (current) {
        await tx.pollAnswer.update({ where: { id: current.id }, data: { isCurrent: false } })
      }

      const created = await tx.pollAnswer.create({
        data: {
          pollResponseId: responseId,
          pollQuestionId,
          revision: current ? current.revision + 1 : 1,
          valueJson: input.valueJson as any,
          supersedesId: current?.id,
          isCurrent: true,
          requestId: input.requestId,
        },
      })
      return toPollAnswer(created)
    })
  }

  async completeResponse(pollId: string, responseId: string, callerId: string) {
    const response = await db.pollResponse.findUnique({ where: { id: responseId } })
    if (!response || response.pollId !== pollId) throw { statusCode: 404, message: 'Poll response not found' }
    if (response.respondentId !== callerId) throw { statusCode: 403, message: 'Not your poll response' }

    const poll = await db.poll.findUnique({ where: { id: pollId }, select: { allowPartialCompletion: true } })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }

    if (!poll.allowPartialCompletion) {
      const [questionCount, answeredCount] = await Promise.all([
        db.pollQuestion.count({ where: { pollId } }),
        db.pollAnswer.count({ where: { pollResponseId: responseId, isCurrent: true } }),
      ])
      if (answeredCount < questionCount) {
        throw { statusCode: 400, message: 'This poll requires every question answered before completion' }
      }
    }

    const updated = await db.pollResponse.update({
      where: { id: responseId },
      data: { status: 'COMPLETED', completedAt: new Date() },
      include: { answers: true },
    })
    return toPollResponse(updated)
  }
}
