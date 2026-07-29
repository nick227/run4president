import { db } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { appendPostEvent, POST_INCLUDE } from './PostService'
import { appendPollRiverEvent } from './PollService'
import { appendDebateRiverEvent, DEBATE_INCLUDE } from './DebateService'

const POLL_INCLUDE = {
  pollQuestions: {
    include: { questionVersion: true },
    orderBy: { order: 'asc' as const },
  },
}

const POLICY_VERSION = 'v1'

function toReport(r: any) {
  return {
    id: r.id,
    reporterId: r.reporterId,
    subjectType: r.subjectType,
    subjectId: r.subjectId,
    reasonCategory: r.reasonCategory,
    details: r.details,
    status: r.status,
    caseId: r.caseId,
    createdAt: r.createdAt,
  }
}

function toCase(c: any) {
  return {
    id: c.id,
    subjectType: c.subjectType,
    subjectId: c.subjectId,
    status: c.status,
    assignedToId: c.assignedToId,
    priority: c.priority,
    ruleCode: c.ruleCode,
    resolutionNotes: c.resolutionNotes,
    resolvedAt: c.resolvedAt,
    version: c.version,
  }
}

export class ReportService {
  async create(reporterId: string, input: { subjectType: string; subjectId: string; reasonCategory: string; details?: string }) {
    // A report always lands in the moderation queue — reuse an existing
    // open case for the same subject rather than fragmenting review across
    // duplicate cases when several members report the same thing.
    const report = await db.$transaction(async (tx) => {
      let openCase = await tx.moderationCase.findFirst({
        where: { subjectType: input.subjectType, subjectId: input.subjectId, status: { in: ['OPEN', 'IN_REVIEW'] } },
      })
      if (!openCase) {
        openCase = await tx.moderationCase.create({
          data: { subjectType: input.subjectType, subjectId: input.subjectId },
        })
      }
      return tx.report.create({
        data: {
          reporterId,
          subjectType: input.subjectType,
          subjectId: input.subjectId,
          reasonCategory: input.reasonCategory as any,
          details: input.details,
          caseId: openCase.id,
        },
      })
    })
    return toReport(report)
  }
}

export class ModerationService {
  async listCases(opts: { cursor?: string; limit?: number; status?: string; priority?: string; assignedToId?: string }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const cases = await db.moderationCase.findMany({
      where: {
        ...(opts.status ? { status: opts.status as any } : {}),
        ...(opts.priority ? { priority: opts.priority as any } : {}),
        ...(opts.assignedToId ? { assignedToId: opts.assignedToId } : {}),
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

    const hasMore = cases.length > limit
    const items = hasMore ? cases.slice(0, limit) : cases
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toCase), meta: { hasMore, nextCursor } }
  }

  async getCase(caseId: string) {
    const moderationCase = await db.moderationCase.findUnique({ where: { id: caseId } })
    if (!moderationCase) throw { statusCode: 404, message: 'Moderation case not found' }
    return toCase(moderationCase)
  }

  async createAction(
    caseId: string,
    actorId: string,
    input: { requestId?: string; actionType: string; reasonCode?: string; targetType: string; targetId: string },
  ) {
    const moderationCase = await db.moderationCase.findUnique({ where: { id: caseId } })
    if (!moderationCase) throw { statusCode: 404, message: 'Moderation case not found' }

    if (input.requestId) {
      const existing = await db.moderationAction.findUnique({ where: { requestId: input.requestId } })
      if (existing) return this.getCase(caseId)
    }

    await db.$transaction(async (tx) => {
      await tx.moderationAction.create({
        data: {
          caseId,
          actorId,
          actionType: input.actionType as any,
          requestId: input.requestId,
          reasonCode: input.reasonCode,
          targetType: input.targetType,
          targetId: input.targetId,
        },
      })
      await tx.auditEvent.create({
        data: {
          actorId,
          action: input.actionType,
          subjectType: input.targetType,
          subjectId: input.targetId,
          reasonCode: input.reasonCode,
          policyVersion: POLICY_VERSION,
        },
      })

      await this._applyEffect(tx, input.actionType, input.targetType, input.targetId)

      await tx.moderationCase.update({
        where: { id: caseId },
        data: {
          status: input.actionType === 'OVERRIDE_APPEAL' ? 'APPEAL_RESOLVED' : 'ACTION_TAKEN',
          resolvedAt: new Date(),
          version: { increment: 1 },
        },
      })
    })

    return this.getCase(caseId)
  }

  // Structural side effects only where the schema actually has a field to
  // enforce them with — MUTE_PARTICIPANT, LOCK_COMMENTARY and
  // OVERRIDE_APPEAL have no corresponding state to flip on their target
  // models yet (no "muted" flag on DebateParticipant, no "commentsLocked"
  // on Post, no separate appeal record), so those record the
  // ModerationAction/AuditEvent trail honestly without pretending to
  // enforce something the domain model doesn't support.
  private async _applyEffect(tx: any, actionType: string, targetType: string, targetId: string) {
    switch (actionType) {
      case 'HIDE_CONTENT':
        if (targetType === 'POST') {
          const post = await tx.post.update({
            where: { id: targetId },
            data: { moderationState: 'UNDER_REVIEW', version: { increment: 1 } },
            include: POST_INCLUDE,
          })
          await appendPostEvent(tx, post, 'PostModerated')
        } else if (targetType === 'POLL') {
          const poll = await tx.poll.update({
            where: { id: targetId },
            data: {
              moderationState: 'UNDER_REVIEW',
              version: { increment: 1 },
              riverVersion: { increment: 1 },
            },
            include: POLL_INCLUDE,
          })
          await appendPollRiverEvent(tx, poll, 'PollModerated')
        } else if (targetType === 'DEBATE') {
          const debate = await tx.debate.update({
            where: { id: targetId },
            data: { moderationState: 'UNDER_REVIEW', version: { increment: 1 } },
            include: DEBATE_INCLUDE,
          })
          await appendDebateRiverEvent(tx, debate, 'DebateModerated')
        } else if (targetType === 'COMMENT') {
          await tx.comment.update({ where: { id: targetId }, data: { status: 'HIDDEN' } })
        }
        break
      case 'REMOVE_CONTENT':
        if (targetType === 'POST') {
          const post = await tx.post.update({
            where: { id: targetId },
            data: {
              moderationState: 'REMOVED',
              deletedAt: new Date(),
              version: { increment: 1 },
            },
            include: POST_INCLUDE,
          })
          await appendPostEvent(tx, post, 'PostModerated')
        } else if (targetType === 'POLL') {
          const poll = await tx.poll.update({
            where: { id: targetId },
            data: {
              moderationState: 'REMOVED',
              status: 'CANCELED',
              version: { increment: 1 },
              riverVersion: { increment: 1 },
            },
            include: POLL_INCLUDE,
          })
          await appendPollRiverEvent(tx, poll, 'PollModerated')
        } else if (targetType === 'DEBATE') {
          const debate = await tx.debate.update({
            where: { id: targetId },
            data: {
              moderationState: 'REMOVED',
              status: 'CANCELED',
              endedAt: new Date(),
              version: { increment: 1 },
            },
            include: DEBATE_INCLUDE,
          })
          await appendDebateRiverEvent(tx, debate, 'DebateModerated')
        } else if (targetType === 'COMMENT') {
          await tx.comment.update({ where: { id: targetId }, data: { status: 'REMOVED', deletedAt: new Date() } })
        }
        break
      case 'SUSPEND_CAMPAIGN':
        if (targetType === 'CAMPAIGN') {
          await tx.campaign.update({ where: { id: targetId }, data: { status: 'SUSPENDED_PLATFORM', suspendedAt: new Date() } })
        }
        break
      case 'SUSPEND_USER':
        if (targetType === 'USER') {
          await tx.user.update({ where: { id: targetId }, data: { suspendedAt: new Date() } })
        }
        break
      case 'REMOVE_PARTICIPANT':
        if (targetType === 'DEBATE_PARTICIPANT') {
          const participant = await tx.debateParticipant.update({
            where: { id: targetId },
            data: { status: 'REMOVED' },
          })
          const debate = await tx.debate.update({
            where: { id: participant.debateId },
            data: { version: { increment: 1 } },
            include: DEBATE_INCLUDE,
          })
          await appendDebateRiverEvent(tx, debate, 'DebateParticipantsUpdated')
        }
        break
      case 'TERMINATE_EVENT':
        if (targetType === 'DEBATE') {
          const existing = await tx.debate.findUnique({ where: { id: targetId }, select: { status: true } })
          if (existing) {
            const debate = await tx.debate.update({
              where: { id: targetId },
              data: { status: 'CANCELED', endedAt: new Date(), version: { increment: 1 } },
              include: DEBATE_INCLUDE,
            })
            await appendDebateRiverEvent(tx, debate, 'DebateCanceled')
          }
        }
        break
      // WARN, MUTE_PARTICIPANT, LOCK_COMMENTARY, OVERRIDE_APPEAL: no
      // structural target mutation — the action/audit trail above is the
      // record.
    }
  }
}
