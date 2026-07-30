import { randomUUID } from 'crypto'
import { db, RIVER_RENDER_KIND } from '@project/db'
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
    description: p.description ?? null,
    thumbnailMediaUrl: p.thumbnailMedia?.url ?? null,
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
    moderationState: p.moderationState,
    questions: (p.pollQuestions ?? []).map(toPollQuestion),
  }
}

function toPollQuestion(pq: any) {
  const q = pq.questionVersion
  return {
    id: pq.id,
    pollId: pq.pollId,
    questionVersionId: pq.questionVersionId,
    order: pq.order,
    config: pq.configJson ?? null,
    question: q
      ? {
          id: q.id,
          code: q.code,
          version: q.version,
          wording: q.wording,
          answerType: q.answerType,
          options: normalizedOptions(q),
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

const POLL_INCLUDE = {
  pollQuestions: { include: { questionVersion: true }, orderBy: { order: 'asc' as const } },
  thumbnailMedia: true,
}

// PARTY_MEMBERS/INVITE_ONLY polls need an eligibility check this generic
// read path doesn't do — every caller here is already authenticated
// (bearerAuth on all poll routes), so PUBLIC + AUTHENTICATED is exactly
// "anyone signed in may read this."
const READABLE_AUDIENCE = { in: ['PUBLIC', 'AUTHENTICATED'] as ('PUBLIC' | 'AUTHENTICATED')[] }

function resultsAreVisible(poll: any) {
  return poll.resultVisibility === 'LIVE'
    || (poll.resultVisibility === 'ON_CLOSE' && ['CLOSED', 'ARCHIVED'].includes(poll.status))
    || (poll.resultVisibility === 'MANUAL'
      && Boolean(poll.resultVisibleAt && new Date(poll.resultVisibleAt).getTime() <= Date.now()))
}

export function normalizedOptions(question: any) {
  if (question.answerType === 'YES_NO') {
    return [{ value: 'YES', label: 'Yes' }, { value: 'NO', label: 'No' }]
  }
  if (question.answerType === 'SCALE') {
    return Array.from({ length: 5 }, (_, index) => ({ value: index + 1, label: String(index + 1) }))
  }
  if (question.answerType === 'RATING') {
    const max = question.optionsJson?.ratingMax === 10 ? 10 : 5
    return Array.from({ length: max }, (_, index) => ({ value: index + 1, label: String(index + 1) }))
  }
  return Array.isArray(question.optionsJson)
    ? question.optionsJson.map((option: any) => ({
        value: String(option?.value ?? ''),
        label: String(option?.label ?? option?.value ?? ''),
        shortLabel: option?.shortLabel ? String(option.shortLabel) : undefined,
        imageMediaId: option?.imageMediaId ?? null,
        imageUrl: option?.imageUrl ?? null,
      }))
    : []
}

// Marks a Question row as minted by the simple poll builder rather than the
// curated, editorial question bank — grep-able so a future deletePoll (no
// such operation exists yet) knows which Questions are safe to garbage
// collect. Lifecycle decision: an ad-hoc Question is scoped 1:1 to the poll
// that created it and is never reused elsewhere, so deleting that poll
// should delete its ad-hoc Questions too (not leave them orphaned) —
// opposite of a bank Question, which must never be deleted while anything
// could still reference it. When deletePoll is built: after cascading the
// poll's own PollQuestion rows, delete any `code` under this prefix that
// now has zero remaining `pollQuestions` rows; never touch anything else.
const AD_HOC_QUESTION_CODE_PREFIX = 'poll-question-'

function deriveVisibility(audience: string): 'PUBLIC' | 'AUTHENTICATED' | 'PARTY_MEMBERS' {
  if (audience === 'AUTHENTICATED') return 'AUTHENTICATED'
  if (audience === 'PARTY_MEMBERS') return 'PARTY_MEMBERS'
  return 'PUBLIC'
}

function assertMaxSelections(config: { maxSelections?: unknown } | undefined, optionCount: number) {
  const maxSelections = config?.maxSelections
  if (!Number.isInteger(maxSelections) || (maxSelections as number) < 1 || (maxSelections as number) > optionCount) {
    throw { statusCode: 400, message: `Maximum selections must be an integer from 1 through ${optionCount}` }
  }
}

// Every choice answer needs text, an image, or both — a blank option with
// neither is a builder authoring error, not a valid poll answer.
function assertValidAnswerOption(option: { value?: string; label?: string; imageMediaId?: string }, index: number) {
  const text = (option.label ?? option.value ?? '').trim()
  if (!text && !option.imageMediaId) {
    throw { statusCode: 400, message: `Answer ${index + 1} needs text, an image, or both` }
  }
}

async function resolveOptionImages(options: Array<{ value?: string; label?: string; imageMediaId?: string }>) {
  const mediaIds = [...new Set(options.map((o) => o.imageMediaId).filter((id): id is string => Boolean(id)))]
  const media = mediaIds.length
    ? await db.media.findMany({ where: { id: { in: mediaIds } }, select: { id: true, url: true } })
    : []
  const urlById = new Map(media.map((m) => [m.id, m.url]))
  return options.map((option, index) => {
    const value = option.value?.trim() || String(index)
    const label = option.label?.trim() || value
    if (option.imageMediaId && !urlById.has(option.imageMediaId)) {
      throw { statusCode: 400, message: `Answer image ${option.imageMediaId} was not found` }
    }
    // imageUrl is a denormalized snapshot (today, Media.url is a permanent
    // /media/{id}/content path, not an expiring signed URL — see
    // MediaService.complete). imageMediaId is kept alongside it so a future
    // storage-backend migration (content.prisma's MediaObject doc comment
    // already anticipates moving to S3-compatible storage) can re-resolve
    // every option's image from a stable ID instead of a possibly-stale URL.
    return {
      value,
      label,
      imageMediaId: option.imageMediaId ?? null,
      imageUrl: option.imageMediaId ? urlById.get(option.imageMediaId) ?? null : null,
    }
  })
}

// Builds the optionsJson for a self-authored (non-bank) question — the
// simple poll builder's single-question path. Returns the option count too,
// since MULTIPLE_CHOICE's maxSelections validation needs it and RATING/text
// questions have no discrete options array to count.
async function buildInlineQuestionOptions(newQuestion: {
  wording: string
  answerType: string
  options?: Array<{ value?: string; label?: string; imageMediaId?: string }>
  ratingMax?: number
}): Promise<{ optionsJson: unknown; optionCount: number }> {
  if (newQuestion.answerType === 'RATING') {
    if (newQuestion.ratingMax !== 5 && newQuestion.ratingMax !== 10) {
      throw { statusCode: 400, message: 'A rating poll must choose a 1–5 or 1–10 scale' }
    }
    return { optionsJson: { ratingMax: newQuestion.ratingMax }, optionCount: newQuestion.ratingMax }
  }
  if (newQuestion.answerType === 'LONG_TEXT') {
    return { optionsJson: null, optionCount: 0 }
  }
  if (newQuestion.answerType !== 'SINGLE_CHOICE' && newQuestion.answerType !== 'MULTIPLE_CHOICE') {
    throw { statusCode: 400, message: 'The poll builder only supports SINGLE_CHOICE, MULTIPLE_CHOICE, RATING, or LONG_TEXT' }
  }
  const options = newQuestion.options ?? []
  if (options.length < 2 || options.length > 10) {
    throw { statusCode: 400, message: 'A choice poll needs between 2 and 10 answers' }
  }
  options.forEach(assertValidAnswerOption)
  const resolved = await resolveOptionImages(options)
  return { optionsJson: resolved, optionCount: resolved.length }
}

function validateAnswer(question: any, value: unknown, config?: { maxSelections?: number } | null) {
  const candidate = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  if (question.answerType === 'RATING') {
    const max = normalizedOptions(question).length
    if (!Number.isInteger(candidate.value) || Number(candidate.value) < 1 || Number(candidate.value) > max) {
      throw { statusCode: 400, message: `Rating answer must be an integer from 1 through ${max}` }
    }
    return
  }
  if (question.answerType === 'YES_NO') {
    // Boolean is the legacy dedicated-flow representation; inline River
    // voting uses the explicit choice object.
    if (value !== true && value !== false && candidate.choice !== 'YES' && candidate.choice !== 'NO') {
      throw { statusCode: 400, message: 'Answer must be YES or NO' }
    }
    return
  }
  if (question.answerType === 'SINGLE_CHOICE') {
    const allowed = new Set(normalizedOptions(question).map((option: { value: string | number }) => option.value))
    if (typeof candidate.choice !== 'string' || !allowed.has(candidate.choice)) {
      throw { statusCode: 400, message: 'Answer must match one of the poll options' }
    }
    return
  }
  if (question.answerType === 'SCALE') {
    if (!Number.isInteger(candidate.value) || Number(candidate.value) < 1 || Number(candidate.value) > 5) {
      throw { statusCode: 400, message: 'Scale answer must be an integer from 1 through 5' }
    }
    return
  }
  if (question.answerType === 'MULTIPLE_CHOICE' || question.answerType === 'RANKING') {
    const choices = candidate.choice
    const allowed = new Set(normalizedOptions(question).map((option: { value: string | number }) => String(option.value)))
    if (!Array.isArray(choices) || choices.length === 0
      || new Set(choices).size !== choices.length
      || choices.some((choice) => typeof choice !== 'string' || !allowed.has(choice))) {
      throw { statusCode: 400, message: 'Answer choices must be unique configured poll options' }
    }
    if (question.answerType === 'MULTIPLE_CHOICE' && config?.maxSelections && choices.length > config.maxSelections) {
      throw { statusCode: 400, message: `You may select up to ${config.maxSelections} options` }
    }
    return
  }
  if (question.answerType === 'NUMERIC') {
    if (typeof candidate.value !== 'number' || !Number.isFinite(candidate.value)) {
      throw { statusCode: 400, message: 'Answer must be a finite number' }
    }
    return
  }
  if (question.answerType === 'SHORT_TEXT' || question.answerType === 'LONG_TEXT') {
    if (typeof candidate.text !== 'string' || !candidate.text.trim()) {
      throw { statusCode: 400, message: 'Answer text is required' }
    }
    if (candidate.text.length > (question.answerType === 'SHORT_TEXT' ? 500 : 10_000)) {
      throw { statusCode: 400, message: 'Answer text is too long' }
    }
  }
}

async function aggregatePoll(tx: any, pollId: string, pollQuestions: any[]) {
  const questions = await Promise.all(pollQuestions.map(async (pollQuestion) => {
    const answers = await tx.pollAnswer.findMany({
      where: {
        pollQuestionId: pollQuestion.id,
        isCurrent: true,
        pollResponse: { status: 'COMPLETED' },
      },
      select: { valueJson: true },
    })
    const tally: Record<string, number> = {}
    // MULTIPLE_CHOICE answers store every selected option as one array —
    // tally each selected option independently so a per-option results bar
    // means "% of respondents who picked this," not "% who picked this
    // exact combination."
    const isMultiSelect = pollQuestion.questionVersion?.answerType === 'MULTIPLE_CHOICE'
    for (const answer of answers) {
      const value = answer.valueJson as any
      if (isMultiSelect && value && Array.isArray(value.choice)) {
        for (const choice of value.choice) {
          const key = JSON.stringify({ choice })
          tally[key] = (tally[key] ?? 0) + 1
        }
        continue
      }
      const key = JSON.stringify(value)
      tally[key] = (tally[key] ?? 0) + 1
    }
    return { pollQuestionId: pollQuestion.id, tally }
  }))
  const sampleSize = await tx.pollResponse.count({ where: { pollId, status: 'COMPLETED' } })
  return { sampleSize, questions }
}

async function assertCanParticipate(client: any, poll: any, userId: string) {
  if (poll.moderationState !== 'CLEAN') throw { statusCode: 403, message: 'Poll is unavailable' }
  if (poll.audience === 'INVITE_ONLY') {
    throw { statusCode: 403, message: 'This poll requires an invitation' }
  }
  if (poll.audience === 'PARTY_MEMBERS') {
    if (!poll.ownerPartyId) throw { statusCode: 403, message: 'This party poll is unavailable' }
    const membership = await client.partyMembership.findFirst({
      where: { partyId: poll.ownerPartyId, userId, status: 'ACTIVE' },
      select: { id: true },
    })
    if (!membership) throw { statusCode: 403, message: 'This poll is limited to active party members' }
  }
}

export async function appendPollRiverEvent(tx: any, poll: any, eventType: string) {
  const aggregate = await aggregatePoll(tx, poll.id, poll.pollQuestions)
  const first = poll.pollQuestions[0]
  const question = first?.questionVersion
  const visibleAudience = poll.audience === 'PUBLIC' || poll.audience === 'AUTHENTICATED'
  const visibleStatus = ['ACTIVE', 'SCHEDULED', 'CLOSED', 'ARCHIVED'].includes(poll.status)
  const projectable = poll.visibility === 'PUBLIC' || poll.visibility === 'AUTHENTICATED'
  const suppressed = !visibleAudience || !visibleStatus || !projectable || poll.moderationState !== 'CLEAN'

  await appendRiverDomainEvent(tx, {
    eventType,
    entityType: 'Poll',
    entityId: poll.id,
    entityVersion: poll.riverVersion,
    river: {
      dedupeKey: `poll:${poll.id}`,
      sourceEntityType: 'Poll',
      creatorType: poll.ownerCampaignId ? 'CAMPAIGN' : 'SYSTEM',
      creatorCampaignId: poll.ownerCampaignId,
      partyId: poll.ownerPartyId,
      publishedAt: new Date().toISOString(),
      visibility: poll.audience === 'AUTHENTICATED' ? 'AUTHENTICATED' : 'PUBLIC',
      renderKind: RIVER_RENDER_KIND.poll,
      suppressed,
      renderPayload: {
        creatorDisplayName: poll.ownerType === 'PLATFORM' ? 'Platform poll' : null,
        title: poll.purpose ?? question?.wording ?? 'Community poll',
        excerpt: poll.description ?? question?.wording ?? `${poll.pollQuestions.length} poll questions`,
        thumbnailUrl: poll.thumbnailMedia?.url ?? null,
        pollStatus: poll.status,
        startAt: poll.startAt?.toISOString() ?? null,
        endAt: poll.endAt?.toISOString() ?? null,
        resultVisibility: poll.resultVisibility,
        resultsVisible: resultsAreVisible(poll),
        allowRevision: poll.allowRevision === true,
        sampleSize: aggregate.sampleSize,
        questions: aggregate.questions,
        inlineEligible: poll.pollQuestions.length === 1
          && ['YES_NO', 'SINGLE_CHOICE', 'SCALE', 'RATING', 'MULTIPLE_CHOICE'].includes(question?.answerType),
        pollQuestionId: first?.id ?? null,
        answerType: question?.answerType ?? null,
        wording: question?.wording ?? null,
        options: question ? normalizedOptions(question) : [],
        config: first?.configJson ?? null,
      },
    },
  })
}

async function closeExpiredPoll(pollId: string) {
  return db.$transaction(async (tx) => {
    const result = await tx.poll.updateMany({
      where: {
        id: pollId,
        status: { in: ['ACTIVE', 'SCHEDULED'] },
        endAt: { lte: new Date() },
      },
      data: {
        status: 'CLOSED',
        version: { increment: 1 },
        riverVersion: { increment: 1 },
      },
    })
    if (result.count === 0) return false
    const poll = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
    await appendPollRiverEvent(tx, poll, 'PollClosed')
    return true
  })
}

async function activateScheduledPoll(pollId: string) {
  return db.$transaction(async (tx) => {
    const now = new Date()
    const result = await tx.poll.updateMany({
      where: {
        id: pollId,
        status: 'SCHEDULED',
        startAt: { lte: now },
        OR: [{ endAt: null }, { endAt: { gt: now } }],
      },
      data: {
        status: 'ACTIVE',
        version: { increment: 1 },
        riverVersion: { increment: 1 },
      },
    })
    if (result.count === 0) return false
    const poll = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
    await appendPollRiverEvent(tx, poll, 'PollOpened')
    return true
  })
}

export class PollService {
  private async assertCanManage(userId: string, pollId: string) {
    const [actor, poll] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { role: true, campaign: { select: { id: true } } },
      }),
      db.poll.findUnique({
        where: { id: pollId },
        select: { ownerType: true, ownerCampaignId: true },
      }),
    ])
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    const staff = actor?.role === 'ADMIN' || actor?.role === 'MODERATOR'
    const campaignOwner = poll.ownerType === 'CAMPAIGN' && poll.ownerCampaignId === actor?.campaign?.id
    if (!staff && !campaignOwner) throw { statusCode: 403, message: 'You cannot manage this poll' }
  }

  async list(
    opts: { cursor?: string; limit?: number; ownerCampaignId?: string; ownerPartyId?: string; status?: string },
    viewerId?: string,
  ) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    // AUTHENTICATED-audience polls are only "readable" to a caller who is
    // actually authenticated — this route has security:[] so guests can
    // reach it too, and a guest must see PUBLIC only.
    const audienceFilter = viewerId ? READABLE_AUDIENCE : ('PUBLIC' as const)

    const polls = await db.poll.findMany({
      where: {
        visibility: audienceFilter,
        audience: audienceFilter,
        moderationState: 'CLEAN',
        status: {
          in: opts.status && ['SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED'].includes(opts.status)
            ? [opts.status as any]
            : opts.status
              ? []
              : ['SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED'],
        },
        ...(opts.ownerCampaignId ? { ownerCampaignId: opts.ownerCampaignId } : {}),
        ...(opts.ownerPartyId ? { ownerPartyId: opts.ownerPartyId } : {}),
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
      description?: string
      thumbnailMediaId?: string
      slug?: string
      audience?: string
      identityDisclosure?: string
      allowPartialCompletion?: boolean
      allowRevision?: boolean
      resultVisibility?: string
      startAt?: string
      endAt?: string
      questions: {
        questionVersionId?: string
        order: number
        config?: { maxSelections?: number }
        newQuestion?: {
          wording: string
          answerType: string
          options?: Array<{ value?: string; label?: string; imageMediaId?: string }>
          ratingMax?: number
        }
      }[]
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
    const startAt = input.startAt ? new Date(input.startAt) : null
    const endAt = input.endAt ? new Date(input.endAt) : null
    if (startAt && endAt && endAt <= startAt) {
      throw { statusCode: 400, message: 'endAt must be later than startAt' }
    }
    if (endAt && endAt <= new Date()) throw { statusCode: 400, message: 'endAt must be in the future' }

    for (const item of input.questions) {
      if (Boolean(item.questionVersionId) === Boolean(item.newQuestion)) {
        throw { statusCode: 400, message: 'Each question needs exactly one of questionVersionId or newQuestion' }
      }
    }

    const bankIds = input.questions.map((q) => q.questionVersionId).filter((id): id is string => Boolean(id))
    const foundBank = bankIds.length
      ? await db.question.findMany({
          where: { id: { in: bankIds } },
          select: { id: true, status: true, answerType: true, optionsJson: true },
        })
      : []
    if (foundBank.length !== new Set(bankIds).size) {
      throw { statusCode: 400, message: 'One or more questionVersionId values do not exist' }
    }
    const bankById = new Map(foundBank.map((q) => [q.id, q]))
    for (const question of foundBank) {
      if (question.answerType === 'SINGLE_CHOICE' && normalizedOptions(question).length < 2) {
        throw { statusCode: 400, message: 'Single-choice poll questions need at least two options' }
      }
    }

    if (input.thumbnailMediaId) {
      const thumbnail = await db.media.findUnique({ where: { id: input.thumbnailMediaId }, select: { id: true } })
      if (!thumbnail) throw { statusCode: 400, message: 'Poll thumbnail media was not found' }
    }

    const poll = await db.$transaction(async (tx) => {
      const questionRows = await Promise.all(input.questions.map(async (item) => {
        if (item.questionVersionId) {
          const bank = bankById.get(item.questionVersionId)!
          if (bank.answerType === 'MULTIPLE_CHOICE') {
            assertMaxSelections(item.config, normalizedOptions(bank).length)
          }
          return { questionVersionId: item.questionVersionId, order: item.order, configJson: item.config ?? undefined }
        }
        const newQuestion = item.newQuestion!
        const { optionsJson, optionCount } = await buildInlineQuestionOptions(newQuestion)
        if (newQuestion.answerType === 'MULTIPLE_CHOICE') {
          assertMaxSelections(item.config, optionCount)
        }
        const created = await tx.question.create({
          data: {
            code: `${AD_HOC_QUESTION_CODE_PREFIX}${randomUUID()}`,
            version: 1,
            wording: newQuestion.wording,
            answerType: newQuestion.answerType as any,
            optionsJson: optionsJson as any,
            status: 'ACTIVE',
            locale: 'en',
          },
        })
        return { questionVersionId: created.id, order: item.order, configJson: item.config ?? undefined }
      }))

      return tx.poll.create({
        data: {
          ownerType: input.ownerType,
          ownerCampaignId: input.ownerType === 'CAMPAIGN' ? input.ownerCampaignId : undefined,
          ownerPartyId: input.ownerType === 'PARTY' ? input.ownerPartyId : undefined,
          purpose: input.purpose,
          description: input.description,
          thumbnailMediaId: input.thumbnailMediaId || undefined,
          slug: input.slug || undefined,
          audience: (input.audience as any) ?? 'PUBLIC',
          visibility: deriveVisibility(input.audience ?? 'PUBLIC'),
          identityDisclosure: (input.identityDisclosure as any) ?? 'PRIVATE_TO_PLATFORM',
          allowPartialCompletion: input.allowPartialCompletion ?? true,
          allowRevision: input.allowRevision ?? false,
          resultVisibility: (input.resultVisibility as any) ?? 'ON_CLOSE',
          startAt: startAt ?? undefined,
          endAt: endAt ?? undefined,
          pollQuestions: { create: questionRows },
        },
        include: POLL_INCLUDE,
      })
    })
    return toPoll(poll)
  }

  // A DRAFT (unpublished) or AUTHENTICATED/PARTY_MEMBERS-audience poll isn't
  // publicly readable, but its owner (and staff) must still be able to
  // fetch it — otherwise a just-created poll 404s for the one person who
  // needs to see it in order to publish it.
  private async assertReadable(poll: any, viewerId?: string) {
    // This route has security:[] so anonymous callers can reach it too — a
    // guest may only read a PUBLIC-tier poll; the AUTHENTICATED tier
    // requires an actual authenticated caller, not just a matching field
    // on the poll itself.
    const tierOk = (poll.visibility === 'PUBLIC' && poll.audience === 'PUBLIC')
      || (Boolean(viewerId) && poll.visibility === 'AUTHENTICATED' && poll.audience === 'AUTHENTICATED')
    const readable = tierOk
      && poll.moderationState === 'CLEAN'
      && ['SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED'].includes(poll.status)
    if (readable) return
    if (!viewerId) throw { statusCode: 404, message: 'Poll not found' }
    const actor = await db.user.findUnique({ where: { id: viewerId }, select: { role: true, campaign: { select: { id: true } } } })
    const staff = actor?.role === 'ADMIN' || actor?.role === 'MODERATOR'
    const isOwner = poll.ownerType === 'CAMPAIGN' && poll.ownerCampaignId === actor?.campaign?.id
    if (!staff && !isOwner) throw { statusCode: 404, message: 'Poll not found' }
  }

  async get(pollId: string, viewerId?: string) {
    const poll = await db.poll.findUnique({ where: { id: pollId }, include: POLL_INCLUDE })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    await this.assertReadable(poll, viewerId)
    return toPoll(poll)
  }

  async getBySlug(slug: string, viewerId?: string) {
    const poll = await db.poll.findUnique({ where: { slug }, include: POLL_INCLUDE })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    await this.assertReadable(poll, viewerId)
    return toPoll(poll)
  }

  async update(
    userId: string,
    pollId: string,
    input: { version: number; purpose?: string; audience?: string; startAt?: string; endAt?: string },
  ) {
    await this.assertCanManage(userId, pollId)
    const { version, startAt, endAt, audience, ...rest } = input
    const current = await db.poll.findUnique({ where: { id: pollId } })
    if (!current) throw { statusCode: 404, message: 'Poll not found' }
    if (!['DRAFT', 'SCHEDULED', 'ACTIVE'].includes(current.status)) {
      throw { statusCode: 409, message: 'Closed or canceled polls cannot be edited' }
    }
    const nextStart = startAt !== undefined ? new Date(startAt) : current.startAt
    const nextEnd = endAt !== undefined ? new Date(endAt) : current.endAt
    if (nextStart && nextEnd && nextEnd <= nextStart) {
      throw { statusCode: 400, message: 'endAt must be later than startAt' }
    }
    if (nextEnd && nextEnd <= new Date()) throw { statusCode: 400, message: 'endAt must be in the future' }

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.poll.updateMany({
        where: { id: pollId, version },
        data: {
          ...rest,
          ...(audience !== undefined ? { audience: audience as any } : {}),
          ...(startAt !== undefined ? { startAt: new Date(startAt) } : {}),
          ...(endAt !== undefined ? { endAt: new Date(endAt) } : {}),
          version: { increment: 1 },
          riverVersion: { increment: 1 },
        },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Poll was modified by another request — refetch and retry' }
      const poll = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
      if (poll.status !== 'DRAFT') await appendPollRiverEvent(tx, poll, 'PollUpdated')
      return poll
    })
    return toPoll(updated)
  }

  async publish(userId: string, pollId: string) {
    await this.assertCanManage(userId, pollId)
    const poll = await db.poll.findUnique({
      where: { id: pollId },
      include: POLL_INCLUDE,
    })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    if (poll.status !== 'DRAFT') throw { statusCode: 409, message: 'Only a draft poll can be published' }
    if (poll.moderationState !== 'CLEAN') throw { statusCode: 403, message: 'A moderated poll cannot be published' }
    if (poll.pollQuestions.some((item) => item.questionVersion.status !== 'ACTIVE')) {
      throw { statusCode: 400, message: 'Published polls may only use active question versions' }
    }
    for (const item of poll.pollQuestions) {
      if (item.questionVersion.answerType === 'SINGLE_CHOICE' && normalizedOptions(item.questionVersion).length < 2) {
        throw { statusCode: 400, message: 'Single-choice poll questions need at least two options' }
      }
    }
    if (poll.endAt && poll.endAt <= new Date()) throw { statusCode: 400, message: 'A poll cannot publish after its endAt' }
    if (poll.startAt && poll.endAt && poll.endAt <= poll.startAt) {
      throw { statusCode: 400, message: 'endAt must be later than startAt' }
    }

    const nextStatus = poll.startAt && poll.startAt.getTime() > Date.now() ? 'SCHEDULED' : 'ACTIVE'
    const published = await db.$transaction(async (tx) => {
      const updated = await tx.poll.update({
        where: { id: pollId },
        data: { status: nextStatus, version: { increment: 1 }, riverVersion: { increment: 1 } },
        include: POLL_INCLUDE,
      })
      await appendPollRiverEvent(tx, updated, 'PollPublished')
      return updated
    })
    return toPoll(published)
  }

  async unpublish(userId: string, pollId: string) {
    await this.assertCanManage(userId, pollId)
    const updated = await db.$transaction(async (tx) => {
      const completed = await tx.pollResponse.count({ where: { pollId, status: 'COMPLETED' } })
      if (completed > 0) throw { statusCode: 409, message: 'A poll with completed responses cannot be unpublished' }
      const result = await tx.poll.updateMany({
        where: { id: pollId, status: { in: ['ACTIVE', 'SCHEDULED'] } },
        data: { status: 'DRAFT', version: { increment: 1 }, riverVersion: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a published poll can be unpublished' }
      const poll = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
      await appendPollRiverEvent(tx, poll, 'PollUnpublished')
      return poll
    })
    return toPoll(updated)
  }

  async close(userId: string, pollId: string) {
    await this.assertCanManage(userId, pollId)
    const closed = await db.$transaction(async (tx) => {
      const result = await tx.poll.updateMany({
        where: { id: pollId, status: { in: ['ACTIVE', 'SCHEDULED'] } },
        data: { status: 'CLOSED', version: { increment: 1 }, riverVersion: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only an active or scheduled poll can be closed' }
      const updated = await tx.poll.findUniqueOrThrow({ where: { id: pollId }, include: POLL_INCLUDE })
      await appendPollRiverEvent(tx, updated, 'PollClosed')
      return updated
    })
    return toPoll(closed)
  }

  async getResults(pollId: string, viewerId?: string) {
    const poll = await db.poll.findUnique({
      where: { id: pollId },
      include: { pollQuestions: { include: { questionVersion: true }, orderBy: { order: 'asc' } } },
    })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    // Same guest-vs-authenticated tier distinction as assertReadable — this
    // route also has security:[].
    const tierOk = (poll.visibility === 'PUBLIC' && poll.audience === 'PUBLIC')
      || (Boolean(viewerId) && poll.visibility === 'AUTHENTICATED' && poll.audience === 'AUTHENTICATED')
    if (!tierOk || poll.moderationState !== 'CLEAN') {
      throw { statusCode: 403, message: 'Results are not available for this audience' }
    }
    if (poll.status === 'DRAFT') throw { statusCode: 403, message: 'Results are not available before the poll is published' }

    if (!resultsAreVisible(poll)) throw { statusCode: 403, message: 'Results are not yet visible for this poll' }
    const { sampleSize, questions } = await aggregatePoll(db, pollId, poll.pollQuestions)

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
    await activateScheduledPoll(pollId)
    const poll = await db.poll.findUnique({
      where: { id: pollId },
      select: {
        status: true,
        endAt: true,
        audience: true,
        ownerPartyId: true,
        moderationState: true,
      },
    })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    await assertCanParticipate(db, poll, respondentId)
    if (poll.endAt && poll.endAt <= new Date()) {
      await closeExpiredPoll(pollId)
      throw { statusCode: 403, message: 'Poll is closed' }
    }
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
      db.pollQuestion.findUnique({ where: { id: pollQuestionId }, include: { questionVersion: true } }),
      db.poll.findUnique({
        where: { id: pollId },
        select: {
          status: true,
          allowRevision: true,
          endAt: true,
          audience: true,
          ownerPartyId: true,
          moderationState: true,
        },
      }),
    ])
    if (!response || response.pollId !== pollId) throw { statusCode: 404, message: 'Poll response not found' }
    if (response.respondentId !== callerId) throw { statusCode: 403, message: 'Not your poll response' }
    if (!question || question.pollId !== pollId) throw { statusCode: 404, message: 'Poll question not found' }
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    await assertCanParticipate(db, poll, callerId)
    if (poll.status !== 'ACTIVE' || (poll.endAt && poll.endAt <= new Date())) {
      if (poll.endAt && poll.endAt <= new Date()) await closeExpiredPoll(pollId)
      throw { statusCode: 409, message: 'Poll is not currently accepting answers' }
    }
    validateAnswer(question.questionVersion, input.valueJson, question.configJson as any)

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
      if (response.status === 'COMPLETED') {
        const updatedPoll = await tx.poll.update({
          where: { id: pollId },
          data: { riverVersion: { increment: 1 } },
          include: POLL_INCLUDE,
        })
        await appendPollRiverEvent(tx, updatedPoll, 'PollResultsUpdated')
      }
      return toPollAnswer(created)
    })
  }

  async completeResponse(pollId: string, responseId: string, callerId: string) {
    const response = await db.pollResponse.findUnique({ where: { id: responseId } })
    if (!response || response.pollId !== pollId) throw { statusCode: 404, message: 'Poll response not found' }
    if (response.respondentId !== callerId) throw { statusCode: 403, message: 'Not your poll response' }
    if (response.status === 'COMPLETED') {
      const completed = await db.pollResponse.findUniqueOrThrow({
        where: { id: responseId },
        include: { answers: true },
      })
      return toPollResponse(completed)
    }

    const poll = await db.poll.findUnique({
      where: { id: pollId },
      select: {
        allowPartialCompletion: true,
        status: true,
        endAt: true,
        audience: true,
        ownerPartyId: true,
        moderationState: true,
      },
    })
    if (!poll) throw { statusCode: 404, message: 'Poll not found' }
    await assertCanParticipate(db, poll, callerId)
    if (poll.status !== 'ACTIVE' || (poll.endAt && poll.endAt <= new Date())) {
      if (poll.endAt && poll.endAt <= new Date()) await closeExpiredPoll(pollId)
      throw { statusCode: 409, message: 'Poll is not currently accepting responses' }
    }

    if (!poll.allowPartialCompletion) {
      const [questionCount, answeredCount] = await Promise.all([
        db.pollQuestion.count({ where: { pollId } }),
        db.pollAnswer.count({ where: { pollResponseId: responseId, isCurrent: true } }),
      ])
      if (answeredCount < questionCount) {
        throw { statusCode: 400, message: 'This poll requires every question answered before completion' }
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.pollResponse.updateMany({
        where: { id: responseId, status: 'IN_PROGRESS' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      })
      const completed = await tx.pollResponse.findUniqueOrThrow({
        where: { id: responseId },
        include: { answers: true },
      })
      if (result.count > 0) {
        const updatedPoll = await tx.poll.update({
          where: { id: pollId },
          data: { riverVersion: { increment: 1 } },
          include: POLL_INCLUDE,
        })
        await appendPollRiverEvent(tx, updatedPoll, 'PollResultsUpdated')
      }
      return completed
    })
    return toPollResponse(updated)
  }

  async voteInline(pollId: string, respondentId: string, input: { valueJson: unknown; requestId: string }) {
    await activateScheduledPoll(pollId)
    const ended = await db.poll.findFirst({
      where: { id: pollId, status: { in: ['ACTIVE', 'SCHEDULED'] }, endAt: { lte: new Date() } },
      select: { id: true },
    })
    if (ended) {
      await closeExpiredPoll(pollId)
      throw { statusCode: 409, message: 'Poll is closed' }
    }
    return db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `PollVote:${pollId}:${respondentId}`,
      )
      const poll = await tx.poll.findUnique({ where: { id: pollId }, include: POLL_INCLUDE })
      if (!poll) throw { statusCode: 404, message: 'Poll not found' }
      await assertCanParticipate(tx, poll, respondentId)
      if (poll.status !== 'ACTIVE' || (poll.endAt && poll.endAt <= new Date())) {
        throw { statusCode: 409, message: 'Poll is not currently accepting votes' }
      }
      if (poll.pollQuestions.length !== 1) {
        throw { statusCode: 409, message: 'Inline voting is only available for one-question polls' }
      }
      const pollQuestion = poll.pollQuestions[0]!
      if (!['YES_NO', 'SINGLE_CHOICE', 'SCALE', 'RATING', 'MULTIPLE_CHOICE'].includes(pollQuestion.questionVersion.answerType)) {
        throw { statusCode: 409, message: 'This poll answer type requires the full poll form' }
      }
      validateAnswer(pollQuestion.questionVersion, input.valueJson, pollQuestion.configJson as any)

      const retriedAnswer = await tx.pollAnswer.findUnique({
        where: { requestId: input.requestId },
        include: {
          pollResponse: { include: { answers: true } },
        },
      })
      if (retriedAnswer) {
        if (retriedAnswer.pollResponse.pollId !== pollId || retriedAnswer.pollResponse.respondentId !== respondentId) {
          throw { statusCode: 409, message: 'Idempotency key has already been used' }
        }
        const aggregate = await aggregatePoll(tx, pollId, poll.pollQuestions)
        return {
          response: toPollResponse(retriedAnswer.pollResponse),
          ...aggregate,
          resultsVisible: resultsAreVisible(poll),
        }
      }

      const existing = await tx.pollResponse.findUnique({
        where: { pollId_respondentId: { pollId, respondentId } },
        include: { answers: true },
      })
      if (existing?.status === 'COMPLETED') {
        const sameRequest = existing.requestId === input.requestId
        if (sameRequest) {
          const aggregate = await aggregatePoll(tx, pollId, poll.pollQuestions)
          return { response: toPollResponse(existing), ...aggregate, resultsVisible: resultsAreVisible(poll) }
        }
        throw { statusCode: 409, message: 'You have already voted in this poll' }
      }

      const response = existing ?? await tx.pollResponse.create({
        data: { pollId, respondentId, requestId: input.requestId },
        include: { answers: true },
      })
      const current = response.answers.find((answer: any) =>
        answer.pollQuestionId === pollQuestion.id && answer.isCurrent)
      if (current && JSON.stringify(current.valueJson) !== JSON.stringify(input.valueJson) && !poll.allowRevision) {
        throw { statusCode: 409, message: 'This response already has an answer' }
      }
      if (!current || JSON.stringify(current.valueJson) !== JSON.stringify(input.valueJson)) {
        if (current) {
          await tx.pollAnswer.update({ where: { id: current.id }, data: { isCurrent: false } })
        }
        await tx.pollAnswer.create({
          data: {
            pollResponseId: response.id,
            pollQuestionId: pollQuestion.id,
            revision: current ? current.revision + 1 : 1,
            supersedesId: current?.id,
            valueJson: input.valueJson as any,
            requestId: input.requestId,
          },
        })
      }
      await tx.pollResponse.update({
        where: { id: response.id },
        data: { status: 'COMPLETED', completedAt: new Date(), requestId: input.requestId },
      })
      const updatedPoll = await tx.poll.update({
        where: { id: pollId },
        data: { riverVersion: { increment: 1 } },
        include: POLL_INCLUDE,
      })
      await appendPollRiverEvent(tx, updatedPoll, 'PollResultsUpdated')
      const completed = await tx.pollResponse.findUniqueOrThrow({
        where: { id: response.id },
        include: { answers: true },
      })
      const aggregate = await aggregatePoll(tx, pollId, updatedPoll.pollQuestions)
      return { response: toPollResponse(completed), ...aggregate, resultsVisible: resultsAreVisible(updatedPoll) }
    })
  }
}
