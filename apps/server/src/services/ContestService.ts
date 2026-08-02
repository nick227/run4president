import { randomUUID } from 'crypto'
import { db, type Prisma } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { contestVisibleWhere } from '../policies/contestVisibility'
import type { PublicReadViewer } from '../policies/publicReadVisibility'
import { appendContestRiverEvent } from './ContestRiverProjection'

const POLICY_VERSION = 'contest-v1'
const MIN_ELECTORATE = 2
const MAX_TRANSITION_RETRIES = 3

const TERMINAL_CONTEST_STATUSES = ['DRAFT', 'CANCELED', 'CERTIFIED', 'ARCHIVED', 'FINALIZED'] as const
type ContestStatus = Prisma.ContestGetPayload<Record<string, never>>['status']
type LifecycleContest = Prisma.ContestGetPayload<{ include: { office: true; categoryTopic: true } }>

export type LifecycleTransitionResult = {
  claimed: true
  contest: LifecycleContest
  transitioned: boolean
  fromStatus: ContestStatus
  toStatus: ContestStatus
  casRetries: number
}

export type LifecycleNotClaimedResult = {
  claimed: false
  transitioned: false
  reason: 'not_claimed'
  casRetries: number
}

export type LifecycleSyncResult = LifecycleTransitionResult | LifecycleNotClaimedResult
export type LifecycleLockMode = 'wait' | 'try'

type Actor = { id: string; role?: string; campaign?: { id: string; handle?: string } | null }

function fail(statusCode: number, message: string, code: string): never {
  throw { statusCode, message, code }
}

function asDate(value: unknown, field: string): Date {
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) fail(400, `${field} must be a valid date-time`, 'VALIDATION_FAILED')
  return date
}

function snapshotCampaign(campaign: any) {
  return {
    id: campaign.id,
    handle: campaign.handle,
    publicName: campaign.publicName,
    portraitMediaId: campaign.portraitMediaId,
    verificationStatus: campaign.verificationStatus,
    currentPartyId: campaign.currentPartyId,
  }
}

function toOption(option: any) {
  return {
    id: option.id,
    contestId: option.contestId,
    campaignId: option.campaignId,
    source: option.source,
    optionType: option.optionType,
    admissionStatus: option.admissionStatus,
    consentStatus: option.consentStatus,
    label: option.label,
    description: option.description,
    sourceSnapshot: option.sourceSnapshotJson,
    ballotOrder: option.ballotOrder,
    consentedAt: option.consentedAt,
    acceptedAt: option.acceptedAt,
    withdrawnAt: option.withdrawnAt,
    createdAt: option.createdAt,
    updatedAt: option.updatedAt,
  }
}

export class ContestService {
  private async recordLifecycleTransition(
    tx: any,
    contest: LifecycleContest,
    fromStatus: ContestStatus,
    eventType: string,
    metadata: Record<string, unknown> = {},
  ) {
    await tx.auditEvent.create({
      data: {
        actorId: null,
        actorType: 'SYSTEM',
        action: eventType,
        subjectType: 'Contest',
        subjectId: contest.id,
        policyVersion: POLICY_VERSION,
        metadataJson: { fromStatus, toStatus: contest.status, ...metadata } as any,
      },
    })
    await appendContestRiverEvent(tx, {
      contestId: contest.id,
      eventType,
      resultSnapshotId: typeof metadata.snapshotId === 'string' ? metadata.snapshotId : undefined,
    })
  }

  private async readViewer(viewerId?: string): Promise<PublicReadViewer> {
    if (!viewerId) return null
    return db.user.findUnique({ where: { id: viewerId }, select: { id: true, role: true } })
  }

  private isAdmin(actor?: Actor) {
    return actor?.role === 'ADMIN' || actor?.role === 'MODERATOR'
  }

  private canManage(contest: { creatorUserId: string }, actor: Actor) {
    return contest.creatorUserId === actor.id || this.isAdmin(actor)
  }

  private validateSchedule(input: any) {
    const nominationStartAt = asDate(input.nominationStartAt, 'nominationStartAt')
    const nominationEndAt = asDate(input.nominationEndAt, 'nominationEndAt')
    const votingStartAt = asDate(input.votingStartAt, 'votingStartAt')
    const votingEndAt = asDate(input.votingEndAt, 'votingEndAt')
    const reviewEndsAt = asDate(input.reviewEndsAt, 'reviewEndsAt')
    if (!(nominationStartAt < nominationEndAt && nominationEndAt <= votingStartAt && votingStartAt < votingEndAt && votingEndAt < reviewEndsAt)) {
      fail(400, 'Schedule must progress from nominations through voting and review', 'SCHEDULE_INVALID')
    }
    const termStartsAt = input.termStartsAt == null ? null : asDate(input.termStartsAt, 'termStartsAt')
    const termEndsAt = input.termEndsAt == null ? null : asDate(input.termEndsAt, 'termEndsAt')
    if ((termStartsAt == null) !== (termEndsAt == null) || (termStartsAt && termEndsAt && termStartsAt >= termEndsAt)) {
      fail(400, 'A valid term requires both term start and term end', 'TERM_INVALID')
    }
    return { nominationStartAt, nominationEndAt, votingStartAt, votingEndAt, reviewEndsAt, termStartsAt, termEndsAt }
  }

  private validateElectorate(input: any) {
    if (input.electorateType === 'PARTY_MEMBERS' && !input.electoratePartyId) {
      fail(400, 'Party-member elections require electoratePartyId', 'ELECTORATE_INVALID')
    }
    if (input.electorateType === 'ALL_LOGGED_IN_USERS' && input.electoratePartyId) {
      fail(400, 'Open elections cannot specify electoratePartyId', 'ELECTORATE_INVALID')
    }
  }

  private async audit(tx: any, actorId: string | null, action: string, contestId: string, metadata?: unknown) {
    const contest = await tx.contest.findUnique({ where: { id: contestId }, select: { version: true } })
    const now = new Date()
    await Promise.all([
      tx.auditEvent.create({
        data: {
          actorId,
          actorType: actorId ? 'USER' : 'SYSTEM',
          action,
          subjectType: 'Contest',
          subjectId: contestId,
          policyVersion: POLICY_VERSION,
          metadataJson: (metadata ?? {}) as any,
        },
      }),
      tx.domainEventOutbox.create({
        data: {
          eventType: action,
          eventVersion: 1,
          entityType: 'Contest',
          entityId: contestId,
          entityVersion: contest?.version ?? 1,
          policyVersion: POLICY_VERSION,
          correlationId: randomUUID(),
          payloadJson: { actorId, metadata: metadata ?? {} } as any,
          occurredAt: now,
          publishedAt: now,
        },
      }),
    ])
  }

  private async eligibleVoterCount(contest: any, client: any = db) {
    if (contest.electorateType === 'ALL_LOGGED_IN_USERS') {
      return client.user.count({ where: { suspendedAt: null, deletedAt: null } })
    }
    const cutoff = contest.membershipCutoffAt as Date | null
    return client.partyMembership.count({
      where: {
        partyId: contest.electoratePartyId,
        ...(cutoff
          ? { joinedAt: { lte: cutoff }, OR: [{ leftAt: null }, { leftAt: { gt: cutoff } }] }
          : { status: 'ACTIVE' }),
      },
    })
  }

  private async voterDecision(contest: any, voterId: string, client: any = db) {
    const user = await client.user.findUnique({ where: { id: voterId }, select: { suspendedAt: true, deletedAt: true } })
    if (!user || user.suspendedAt || user.deletedAt) return { eligible: false, code: 'ACCOUNT_NOT_ACTIVE', snapshot: { source: 'ACCOUNT' } }
    if (contest.electorateType === 'ALL_LOGGED_IN_USERS') {
      return { eligible: true, code: null, snapshot: { source: 'ALL_LOGGED_IN_USERS', decidedAt: new Date() } }
    }
    const cutoff = contest.membershipCutoffAt as Date | null
    const membership = await client.partyMembership.findFirst({
      where: {
        partyId: contest.electoratePartyId,
        userId: voterId,
        ...(cutoff
          ? { joinedAt: { lte: cutoff }, OR: [{ leftAt: null }, { leftAt: { gt: cutoff } }] }
          : { status: 'ACTIVE' }),
      },
      orderBy: { joinedAt: 'desc' },
    })
    return membership
      ? { eligible: true, code: null, snapshot: { source: 'PARTY_MEMBERS', partyId: contest.electoratePartyId, membershipId: membership.id, cutoffAt: cutoff } }
      : { eligible: false, code: 'PARTY_MEMBERSHIP_REQUIRED', snapshot: { source: 'PARTY_MEMBERS', partyId: contest.electoratePartyId, cutoffAt: cutoff } }
  }

  private async viewerState(contest: any, viewerId?: string) {
    if (!viewerId) return null
    const [decision, ballot, campaign] = await Promise.all([
      this.voterDecision(contest, viewerId),
      db.contestBallot.findUnique({ where: { contestId_voterId: { contestId: contest.id, voterId: viewerId } }, select: { id: true } }),
      db.campaign.findUnique({ where: { ownerId: viewerId }, select: { id: true, status: true } }),
    ])
    const canVote = contest.status === 'OPEN' && decision.eligible && !ballot
    return {
      canVote,
      hasVoted: Boolean(ballot),
      canSelfNominate: contest.status === 'NOMINATIONS_OPEN' && contest.selfNominationEnabled && campaign?.status === 'ACTIVE',
      isCreator: contest.creatorUserId === viewerId,
      ineligibilityCode: ballot ? 'BALLOT_ALREADY_CAST' : canVote ? null : decision.code ?? 'CONTEST_NOT_OPEN',
    }
  }

  private async toContest(contest: any, viewerId?: string) {
    const [optionCount, eligibleOptionCount, ballotCount, viewer] = await Promise.all([
      db.contestOption.count({ where: { contestId: contest.id } }),
      db.contestOption.count({ where: { contestId: contest.id, admissionStatus: 'ELIGIBLE', consentStatus: { in: ['ACCEPTED', 'NOT_REQUIRED'] } } }),
      db.contestBallot.count({ where: { contestId: contest.id, status: 'CAST' } }),
      this.viewerState(contest, viewerId),
    ])
    return {
      ...contest,
      office: contest.office,
      category: contest.categoryTopic,
      optionCount,
      eligibleOptionCount,
      ballotCount,
      viewer,
      policySnapshotJson: undefined,
      certifier: undefined,
      electorateParty: undefined,
      categoryTopic: undefined,
    }
  }

  private async acquireLifecycleLock(tx: any, contestId: string, lockMode: LifecycleLockMode) {
    const lockKey = `contest-lifecycle:${contestId}`
    if (lockMode === 'wait') {
      await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', lockKey)
      return true
    }
    const rows = await tx.$queryRawUnsafe(
      'SELECT pg_try_advisory_xact_lock(hashtext($1)) AS acquired',
      lockKey,
    ) as Array<{ acquired: boolean }>
    return rows[0]?.acquired === true
  }

  private async desiredLifecycleStatus(contest: LifecycleContest, now: Date, client: any): Promise<ContestStatus> {
    if (TERMINAL_CONTEST_STATUSES.includes(contest.status as (typeof TERMINAL_CONTEST_STATUSES)[number])) {
      return contest.status
    }
    if (now < contest.nominationStartAt) return 'NOMINATIONS_SCHEDULED'
    if (now < contest.nominationEndAt) return 'NOMINATIONS_OPEN'

    const eligible = await client.contestOption.count({
      where: {
        contestId: contest.id,
        admissionStatus: 'ELIGIBLE',
        consentStatus: { in: ['ACCEPTED', 'NOT_REQUIRED'] },
      },
    })
    if (now < contest.votingStartAt) return eligible >= 2 ? 'VOTING_SCHEDULED' : 'QUALIFICATION'
    if (now < contest.votingEndAt) return eligible >= 2 ? 'OPEN' : 'QUALIFICATION'
    return 'UNDER_REVIEW'
  }

  private async finalizeInTransaction(tx: any, contest: LifecycleContest, now: Date) {
    const contestId = contest.id
    const fromStatus = contest.status
    const idempotencyKey = `contest-result:${contestId}:initial`
    const existing = await tx.contestResultSnapshot.findUnique({ where: { idempotencyKey } })

    // Claim the aggregate version before materializing any result rows. A CAS
    // miss returns without writes, allowing the outer loop to retry cleanly.
    const changed = await tx.contest.updateMany({
      where: { id: contestId, status: fromStatus, version: contest.version },
      data: { status: 'FINALIZED', resultState: 'UNDER_REVIEW', version: { increment: 1 } },
    })
    if (changed.count === 0) return null

    let snapshot = existing
    let quorumMet = existing?.quorumMet
    if (!snapshot) {
      const options = await tx.contestOption.findMany({ where: { contestId, admissionStatus: 'ELIGIBLE', consentStatus: { in: ['ACCEPTED', 'NOT_REQUIRED'] } } })
      const tallies = await tx.contestSelection.groupBy({
        by: ['contestOptionId'],
        where: { contestId, ballot: { status: 'CAST' } },
        _count: { _all: true },
      })
      const counts = new Map(tallies.map((row: any) => [row.contestOptionId, row._count._all]))
      const ranked = options
        .map((option: any) => ({ option, voteCount: counts.get(option.id) ?? 0 }))
        .sort((a: any, b: any) => b.voteCount - a.voteCount || a.option.id.localeCompare(b.option.id))
      const ballotCount = await tx.contestBallot.count({ where: { contestId, status: 'CAST' } })
      quorumMet = ballotCount >= contest.quorum
      const topCount = ranked[0]?.voteCount ?? 0
      const tiedTop = ranked.filter((row: any) => row.voteCount === topCount).length > 1
      snapshot = await tx.contestResultSnapshot.create({
        data: {
          contestId,
          idempotencyKey,
          resultState: 'UNDER_REVIEW',
          methodologyVersion: contest.methodologyVersion,
          eligibleVoterCount: await this.eligibleVoterCount(contest, tx),
          ballotsCast: ballotCount,
          validBallots: ballotCount,
          invalidBallots: 0,
          quorumMet,
          finalizedAt: now,
        },
      })
      await tx.contestResultRow.createMany({
        data: ranked.map((row: any, index: number) => ({
          contestId,
          snapshotId: snapshot!.id,
          contestOptionId: row.option.id,
          rank: index + 1,
          voteCount: row.voteCount,
          outcome: (!quorumMet ? 'NOT_SELECTED' : tiedTop && row.voteCount === topCount ? 'TIED' : index === 0 ? 'WINNER' : 'NOT_SELECTED') as any,
        })),
      })
    }

    const updated = await tx.contest.findUniqueOrThrow({
      where: { id: contestId },
      include: { office: true, categoryTopic: true },
    })
    await this.recordLifecycleTransition(tx, updated, fromStatus, 'contest.result.finalized', {
      snapshotId: snapshot.id,
      quorumMet,
      recovered: Boolean(existing),
    })
    return updated as LifecycleContest
  }

  async syncLifecycle(contestId: string, opts?: { lockMode?: 'wait' }): Promise<LifecycleTransitionResult>
  async syncLifecycle(contestId: string, opts: { lockMode: 'try' }): Promise<LifecycleSyncResult>
  async syncLifecycle(
    contestId: string,
    opts: { lockMode?: LifecycleLockMode } = {},
  ): Promise<LifecycleSyncResult> {
    const lockMode = opts.lockMode ?? 'wait'
    let casRetries = 0
    for (let attempt = 0; attempt < MAX_TRANSITION_RETRIES; attempt += 1) {
      const now = new Date()
      const result = await db.$transaction(async (tx): Promise<LifecycleSyncResult | 'retry'> => {
        const acquired = await this.acquireLifecycleLock(tx, contestId, lockMode)
        if (!acquired) return { claimed: false, transitioned: false, reason: 'not_claimed', casRetries }

        const contest = await tx.contest.findUnique({
          where: { id: contestId },
          include: { office: true, categoryTopic: true },
        })
        if (!contest) fail(404, 'Vote not found', 'NOT_FOUND')
        if (TERMINAL_CONTEST_STATUSES.includes(contest.status as (typeof TERMINAL_CONTEST_STATUSES)[number])) {
          return { claimed: true, contest, transitioned: false, fromStatus: contest.status, toStatus: contest.status, casRetries }
        }
        if (now >= contest.reviewEndsAt) {
          const finalized = await this.finalizeInTransaction(tx, contest, now)
          if (!finalized) return 'retry'
          return { claimed: true, contest: finalized, transitioned: true, fromStatus: contest.status, toStatus: finalized.status, casRetries }
        }

        const fromStatus = contest.status
        const toStatus = await this.desiredLifecycleStatus(contest, now, tx)
        if (toStatus === fromStatus) {
          return { claimed: true, contest, transitioned: false, fromStatus, toStatus, casRetries }
        }
        const changed = await tx.contest.updateMany({
          where: { id: contestId, status: fromStatus, version: contest.version },
          data: { status: toStatus, version: { increment: 1 } },
        })
        if (changed.count === 0) return 'retry'
        const updated = await tx.contest.findUniqueOrThrow({
          where: { id: contestId },
          include: { office: true, categoryTopic: true },
        })
        await this.recordLifecycleTransition(tx, updated, fromStatus, 'contest.lifecycle.transitioned')
        return { claimed: true, contest: updated, transitioned: true, fromStatus, toStatus, casRetries }
      })

      if (result !== 'retry') return result
      casRetries += 1
    }

    throw new Error(`syncLifecycle: exceeded ${MAX_TRANSITION_RETRIES} retries for contest ${contestId}`)
  }

  async list(opts: any, viewerId?: string) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const viewer = await this.readViewer(viewerId)
    if ((opts.mine || opts.inbox) && !viewerId) fail(401, 'Authentication required', 'AUTH_REQUIRED')
    const readScope = opts.mine
      ? { creatorUserId: viewerId }
      : opts.inbox
        ? { options: { some: { campaign: { ownerId: viewerId }, consentStatus: 'PENDING' } } }
        : contestVisibleWhere(viewer, { kind: 'collection' })
    const filters: any = {
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.kind ? { kind: opts.kind } : {}),
      ...(opts.categoryTopicId ? { categoryTopicId: opts.categoryTopicId } : {}),
      ...(cursor ? { OR: [{ createdAt: { lt: new Date(cursor.createdAt) } }, { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } }] } : {}),
    }
    const where: any = { AND: [readScope, filters] }
    const rows = await db.contest.findMany({ where, include: { office: true, categoryTopic: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit + 1 })
    // syncLifecycle returns the authoritative post-transition row — use it
    // directly so there is no stale-read window between the CAS update and a
    // second findMany, and so we skip the redundant refetch + byId Map entirely.
    // Promise.all preserves the order of `rows`, so cursor-pagination order is
    // maintained without any manual re-sort.
    const synced = await Promise.all(rows.map((row) => this.syncLifecycle(row.id)))
    const contests = synced.map((r) => r.contest)
    const hasMore = contests.length > limit
    const items = hasMore ? contests.slice(0, limit) : contests
    const last = items.at(-1)
    return {
      data: await Promise.all(items.map((row) => this.toContest(row, viewerId))),
      meta: { hasMore, nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null },
    }
  }

  async get(contestId: string, viewerId?: string) {
    const viewer = await this.readViewer(viewerId)
    const visible = await db.contest.findFirst({
      where: { id: contestId, AND: [contestVisibleWhere(viewer, { kind: 'detail' })] },
      select: { id: true },
    })
    if (!visible) fail(404, 'Vote not found', 'NOT_FOUND')
    const { contest } = await this.syncLifecycle(contestId)
    return this.toContest(contest, viewerId)
  }

  async create(actor: Actor, input: any) {
    this.validateElectorate(input)
    const schedule = this.validateSchedule(input)
    const category = await db.topic.findFirst({ where: { id: input.categoryTopicId, parent: { slug: 'contest-categories' } } })
    if (!category) fail(400, 'A valid election category is required', 'CATEGORY_INVALID')
    if (input.kind === 'OFFICE_ELECTION' && (!input.officeTitle || !input.officeSlug || !input.scopeType)) {
      fail(400, 'Office elections require an office title, slug, and scope', 'OFFICE_REQUIRED')
    }
    if (input.electoratePartyId) {
      const party = await db.party.findUnique({ where: { id: input.electoratePartyId }, select: { id: true, status: true } })
      if (!party || party.status !== 'ACTIVE') fail(400, 'Electorate party is not active', 'ELECTORATE_INVALID')
    }
    const contest = await db.$transaction(async (tx) => {
      const office = input.kind === 'OFFICE_ELECTION' ? await tx.electionOffice.create({
        data: {
          creatorUserId: actor.id,
          title: input.officeTitle,
          slug: input.officeSlug,
          description: input.officeDescription,
          scopeType: input.scopeType,
          scopeRefId: input.scopeRefId,
          countryCode: input.countryCode?.toUpperCase(),
          seatCount: 1,
        },
      }) : null
      const created = await tx.contest.create({
        data: {
          creatorUserId: actor.id,
          officeId: office?.id,
          categoryTopicId: category.id,
          kind: input.kind,
          title: input.title,
          slug: input.slug,
          description: input.description,
          visibility: input.visibility ?? 'PUBLIC',
          electorateType: input.electorateType,
          electoratePartyId: input.electoratePartyId,
          membershipCutoffAt: input.membershipCutoffAt ? asDate(input.membershipCutoffAt, 'membershipCutoffAt') : null,
          selfNominationEnabled: input.selfNominationEnabled ?? false,
          quorum: input.quorum ?? 1,
          ...schedule,
        },
        include: { office: true, categoryTopic: true },
      })
      await this.audit(tx, actor.id, 'contest.created', created.id)
      return created
    })
    return this.toContest(contest, actor.id)
  }

  async update(contestId: string, actor: Actor, input: any) {
    const contest = await db.contest.findUnique({ where: { id: contestId }, include: { office: true, categoryTopic: true } })
    if (!contest) fail(404, 'Vote not found', 'NOT_FOUND')
    if (!this.canManage(contest, actor)) fail(403, 'Only the creator or an administrator may edit this vote', 'FORBIDDEN')
    if (contest.status !== 'DRAFT') fail(409, 'Published vote policy is locked', 'CONTEST_POLICY_LOCKED')
    if (contest.version !== input.version) fail(409, 'This vote was updated elsewhere', 'VERSION_CONFLICT')
    const merged = { ...contest, ...input }
    this.validateElectorate(merged)
    const schedule = this.validateSchedule(merged)
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.contest.update({
        where: { id: contestId },
        data: {
          title: input.title,
          description: input.description,
          visibility: input.visibility,
          electorateType: input.electorateType,
          electoratePartyId: input.electoratePartyId,
          membershipCutoffAt: input.membershipCutoffAt === undefined ? undefined : input.membershipCutoffAt ? asDate(input.membershipCutoffAt, 'membershipCutoffAt') : null,
          selfNominationEnabled: input.selfNominationEnabled,
          quorum: input.quorum,
          nominationStartAt: schedule.nominationStartAt,
          nominationEndAt: schedule.nominationEndAt,
          votingStartAt: schedule.votingStartAt,
          votingEndAt: schedule.votingEndAt,
          reviewEndsAt: schedule.reviewEndsAt,
          termStartsAt: schedule.termStartsAt,
          termEndsAt: schedule.termEndsAt,
          version: { increment: 1 },
        },
        include: { office: true, categoryTopic: true },
      })
      await this.audit(tx, actor.id, 'contest.updated', contestId)
      return result
    })
    return this.toContest(updated, actor.id)
  }

  async publish(contestId: string, actor: Actor) {
    const contest = await db.contest.findUnique({ where: { id: contestId }, include: { office: true, categoryTopic: true } })
    if (!contest) fail(404, 'Vote not found', 'NOT_FOUND')
    if (!this.canManage(contest, actor)) fail(403, 'Only the creator or an administrator may publish this vote', 'FORBIDDEN')
    if (contest.status !== 'DRAFT') fail(409, 'This vote is already published', 'CONTEST_POLICY_LOCKED')
    const proposed = await db.contestOption.count({ where: { contestId } })
    if (proposed < 2) fail(409, 'At least two proposed candidates are required', 'NEEDS_CANDIDATES')
    const electorateCount = await this.eligibleVoterCount(contest)
    if (electorateCount < MIN_ELECTORATE) fail(409, 'Electorate is too small', 'ELECTORATE_TOO_SMALL')
    const policy = {
      visibility: contest.visibility,
      electorateType: contest.electorateType,
      electoratePartyId: contest.electoratePartyId,
      membershipCutoffAt: contest.membershipCutoffAt,
      ballotMethod: contest.ballotMethod,
      maxSelections: contest.maxSelections,
      quorum: contest.quorum,
      schedule: { nominationStartAt: contest.nominationStartAt, nominationEndAt: contest.nominationEndAt, votingStartAt: contest.votingStartAt, votingEndAt: contest.votingEndAt, reviewEndsAt: contest.reviewEndsAt },
    }
    await db.$transaction(async (tx) => {
      await tx.contest.update({ where: { id: contestId }, data: { publishedAt: new Date(), policySnapshotJson: policy as any, status: 'NOMINATIONS_SCHEDULED', version: { increment: 1 } } })
      await tx.auditEvent.create({ data: {
        actorId: actor.id,
        actorType: 'USER',
        action: 'contest.published',
        subjectType: 'Contest',
        subjectId: contestId,
        policyVersion: POLICY_VERSION,
        metadataJson: policy as any,
      } })
      await appendContestRiverEvent(tx, { contestId, eventType: 'contest.published' })
    })
    return this.get(contestId, actor.id)
  }

  async listOptions(contestId: string, viewerId?: string) {
    await this.get(contestId, viewerId)
    const options = await db.contestOption.findMany({ where: { contestId }, orderBy: [{ ballotOrder: 'asc' }, { createdAt: 'asc' }] })
    return { data: options.map(toOption) }
  }

  private async createOption(contest: any, actor: Actor, campaignId: string, source: 'CREATOR' | 'SELF_NOMINATION' | 'THIRD_PARTY', description?: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, include: { owner: { select: { id: true } } } })
    if (!campaign || campaign.status !== 'ACTIVE') fail(409, 'Only active campaigns may be proposed', 'CANDIDATE_NOT_ACTIVE')
    if (campaign.ownerId === contest.creatorUserId) fail(409, 'The election creator cannot be a candidate', 'CREATOR_CONFLICT')
    const self = campaign.ownerId === actor.id
    if (source === 'SELF_NOMINATION' && !self) fail(403, 'A self-nomination must use your campaign', 'FORBIDDEN')
    const option = await db.$transaction(async (tx) => {
      const created = await tx.contestOption.create({
        data: {
          contestId: contest.id,
          campaignId,
          source,
          admissionStatus: self ? 'ELIGIBLE' : 'PROPOSED',
          consentStatus: self ? 'ACCEPTED' : 'PENDING',
          consentedAt: self ? new Date() : null,
          label: campaign.publicName,
          description,
          sourceSnapshotJson: snapshotCampaign(campaign),
        },
      })
      await tx.contest.update({ where: { id: contest.id }, data: { version: { increment: 1 } } })
      await this.audit(tx, actor.id, 'contest.candidate.proposed', contest.id, { optionId: created.id, campaignId, source })
      return created
    })
    return toOption(option)
  }

  async addOption(contestId: string, actor: Actor, input: any) {
    const { contest } = await this.syncLifecycle(contestId)
    const manager = this.canManage(contest, actor)
    if (input.optionType === 'LOCAL_ENTRY') {
      if (contest.kind === 'OFFICE_ELECTION') fail(409, 'Office elections require campaign candidates', 'OPTION_TYPE_INVALID')
      if (manager ? !['DRAFT', 'NOMINATIONS_OPEN', 'OPEN'].includes(contest.status) : !['NOMINATIONS_OPEN', 'OPEN'].includes(contest.status)) {
        fail(409, 'Option nominations are closed', 'NOMINATIONS_NOT_OPEN')
      }
      const label = String(input.label ?? '').trim()
      if (!label) fail(400, 'A local option label is required', 'VALIDATION_FAILED')
      const duplicate = await db.contestOption.count({ where: { contestId, label: { equals: label, mode: 'insensitive' } } })
      if (duplicate) fail(409, 'That option is already on the ballot', 'OPTION_DUPLICATE')
      const created = await db.$transaction(async (tx) => {
        const row = await tx.contestOption.create({ data: {
          contestId,
          source: manager ? 'CREATOR' : 'THIRD_PARTY',
          optionType: 'LOCAL_ENTRY',
          admissionStatus: 'ELIGIBLE',
          consentStatus: 'NOT_REQUIRED',
          label,
          description: input.description,
          sourceSnapshotJson: { label, description: input.description ?? null },
        } })
        await tx.contest.update({ where: { id: contestId }, data: { version: { increment: 1 } } })
        await this.audit(tx, actor.id, 'contest.option.added', contestId, { optionId: row.id, optionType: 'LOCAL_ENTRY', communityAdded: !manager })
        return row
      })
      return toOption(created)
    }
    if (manager ? !['DRAFT', 'NOMINATIONS_OPEN', 'OPEN'].includes(contest.status) : !['NOMINATIONS_OPEN', 'OPEN'].includes(contest.status)) {
      fail(409, 'Candidate nominations are closed', 'NOMINATIONS_NOT_OPEN')
    }
    if (contest.kind !== 'OFFICE_ELECTION') fail(409, 'This vote uses local ballot options', 'OPTION_TYPE_INVALID')
    if (!input.campaignId) fail(400, 'A campaign is required', 'VALIDATION_FAILED')
    return this.createOption(contest, actor, input.campaignId, manager ? input.source ?? 'CREATOR' : 'THIRD_PARTY', input.description)
  }

  async selfNominate(contestId: string, actor: Actor) {
    const { contest } = await this.syncLifecycle(contestId)
    if (contest.kind !== 'OFFICE_ELECTION') fail(403, 'Only office elections accept campaign nominations', 'NOMINATION_NOT_ALLOWED')
    if (!contest.selfNominationEnabled) fail(403, 'Self-nomination is disabled', 'NOMINATION_NOT_ALLOWED')
    if (!['NOMINATIONS_OPEN', 'OPEN'].includes(contest.status)) fail(409, 'Nominations are not open', 'NOMINATIONS_NOT_OPEN')
    const campaign = await db.campaign.findUnique({ where: { ownerId: actor.id } })
    if (!campaign) fail(409, 'An active campaign is required', 'CANDIDATE_NOT_ACTIVE')
    return this.createOption(contest, actor, campaign.id, 'SELF_NOMINATION')
  }

  async updateOptionStatus(contestId: string, optionId: string, action: string, actor: Actor, reason?: string) {
    const { contest } = await this.syncLifecycle(contestId)
    const option = await db.contestOption.findFirst({ where: { id: optionId, contestId }, include: { campaign: true } })
    if (!option) fail(404, 'Candidate not found', 'NOT_FOUND')
    const isCandidate = option.campaign?.ownerId === actor.id
    let data: any
    if (action === 'consent' || action === 'decline' || action === 'withdraw') {
      if (!option.campaign) fail(409, 'Local options do not use candidacy actions', 'OPTION_ACTION_INVALID')
      if (!isCandidate) fail(403, 'Only the candidate may perform this action', 'FORBIDDEN')
      if (action === 'consent') data = { consentStatus: 'ACCEPTED', consentedAt: new Date(), admissionStatus: 'ELIGIBLE', acceptedAt: new Date() }
      if (action === 'decline') data = { consentStatus: 'DECLINED', admissionStatus: 'REJECTED', rejectedAt: new Date() }
      if (action === 'withdraw') data = { admissionStatus: 'WITHDRAWN', withdrawnAt: new Date() }
    } else if (action === 'admit' || action === 'reject') {
      if (!this.canManage(contest, actor)) fail(403, 'Only the creator or an administrator may decide admission', 'FORBIDDEN')
      if (action === 'admit') {
        if (option.campaign && option.consentStatus !== 'ACCEPTED') fail(409, 'Candidate consent is required', 'OPTION_CONSENT_REQUIRED')
        if (option.campaign && option.campaign.status !== 'ACTIVE') fail(409, 'Candidate campaign is not active', 'CANDIDATE_NOT_ACTIVE')
        data = { admissionStatus: 'ELIGIBLE', acceptedAt: new Date(), rejectedAt: null }
      } else data = { admissionStatus: 'REJECTED', rejectedAt: new Date() }
    } else fail(400, 'Unknown candidate action', 'VALIDATION_FAILED')
    const updated = await db.$transaction(async (tx) => {
      const row = await tx.contestOption.update({ where: { id: optionId }, data })
      await tx.contest.update({ where: { id: contestId }, data: { version: { increment: 1 } } })
      await this.audit(tx, actor.id, `contest.candidate.${action}`, contestId, { optionId, reason })
      return row
    })
    return toOption(updated)
  }

  async getEligibility(contestId: string, voterId: string) {
    const { contest } = await this.syncLifecycle(contestId)
    const [decision, ballot] = await Promise.all([
      this.voterDecision(contest, voterId),
      db.contestBallot.findUnique({ where: { contestId_voterId: { contestId, voterId } }, select: { id: true } }),
    ])
    return {
      contestId,
      canVote: contest.status === 'OPEN' && decision.eligible && !ballot,
      hasVoted: Boolean(ballot),
      ineligibilityCode: ballot ? 'BALLOT_ALREADY_CAST' : contest.status !== 'OPEN' ? 'CONTEST_NOT_OPEN' : decision.code,
    }
  }

  async castBallot(contestId: string, voterId: string, input: any) {
    const prior = await db.contestBallot.findUnique({ where: { requestId: input.requestId }, include: { selections: true } })
    if (prior) {
      if (prior.voterId !== voterId || prior.contestId !== contestId) fail(409, 'Request id is already in use', 'REQUEST_ID_CONFLICT')
      return { ...prior, contestOptionId: prior.selections[0]?.contestOptionId }
    }
    await this.syncLifecycle(contestId)
    return db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`contest:ballot:${contestId}:${voterId}`}))`
      const contest = await tx.contest.findUnique({ where: { id: contestId } })
      if (!contest) fail(404, 'Vote not found', 'NOT_FOUND')
      if (contest.status !== 'OPEN' || new Date() < contest.votingStartAt || new Date() >= contest.votingEndAt) fail(409, 'Voting is not open', 'CONTEST_NOT_OPEN')
      const decision = await this.voterDecision(contest, voterId, tx)
      if (!decision.eligible) fail(403, 'Voter is not eligible', 'VOTER_NOT_ELIGIBLE')
      const option = await tx.contestOption.findFirst({ where: { id: input.contestOptionId, contestId } })
      if (!option || option.admissionStatus !== 'ELIGIBLE' || !['ACCEPTED', 'NOT_REQUIRED'].includes(option.consentStatus)) fail(409, 'Ballot option is not eligible', 'OPTION_NOT_ELIGIBLE')
      const ballot = await tx.contestBallot.create({
        data: {
          contestId,
          voterId,
          requestId: input.requestId,
          assuranceTier: contest.assuranceTier,
          policyVersion: contest.policyVersion,
          eligibilitySnapshotJson: decision.snapshot as any,
          policySnapshotJson: (contest.policySnapshotJson ?? {}) as any,
        },
      })
      await tx.contestSelection.create({ data: { contestId, ballotId: ballot.id, contestOptionId: option.id } })
      await this.audit(tx, voterId, 'contest.ballot.cast', contestId, { ballotId: ballot.id })
      return { ...ballot, contestOptionId: option.id }
    }).catch((error: any) => {
      if (error?.code === 'P2002') fail(409, 'A final ballot has already been cast', 'BALLOT_ALREADY_CAST')
      throw error
    })
  }

  async getResults(contestId: string, viewerId?: string) {
    const contest = await this.get(contestId, viewerId) as any
    if (!['UNDER_REVIEW', 'FINALIZED', 'CERTIFIED', 'ARCHIVED'].includes(contest.status)) {
      return { contestId, visible: false, status: contest.status, rows: [] }
    }
    let snapshot = await db.contestResultSnapshot.findFirst({
      where: { contestId },
      orderBy: { generatedAt: 'desc' },
      include: { rows: { include: { option: true }, orderBy: { rank: 'asc' } } },
    })
    if (!snapshot) {
      const options = await db.contestOption.findMany({ where: { contestId, admissionStatus: 'ELIGIBLE', consentStatus: { in: ['ACCEPTED', 'NOT_REQUIRED'] } } })
      const tallies = await db.contestSelection.groupBy({ by: ['contestOptionId'], where: { contestId, ballot: { status: 'CAST' } }, _count: { _all: true } })
      const counts = new Map(tallies.map((row) => [row.contestOptionId, row._count._all]))
      const rows = options.map((option) => ({ contestOptionId: option.id, campaignId: option.campaignId, label: option.label, voteCount: counts.get(option.id) ?? 0 })).sort((a, b) => b.voteCount - a.voteCount)
      return { contestId, visible: true, status: contest.status, resultState: 'UNDER_REVIEW', ballotsCast: await db.contestBallot.count({ where: { contestId, status: 'CAST' } }), quorumMet: null, rows: rows.map((row, rank) => ({ ...row, rank: rank + 1, outcome: 'NOT_SELECTED' })), finalizedAt: null }
    }
    return {
      contestId,
      visible: true,
      status: contest.status,
      resultState: snapshot.resultState,
      ballotsCast: snapshot.ballotsCast,
      quorumMet: snapshot.quorumMet,
      rows: snapshot.rows.map((row) => ({ contestOptionId: row.contestOptionId, campaignId: row.option.campaignId, label: row.option.label, rank: row.rank, voteCount: row.voteCount, outcome: row.outcome })),
      finalizedAt: snapshot.finalizedAt,
    }
  }

  async certify(contestId: string, actor: Actor) {
    await this.syncLifecycle(contestId)
    return db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`contest:certify:${contestId}`}))`
      const contest = await tx.contest.findUnique({ where: { id: contestId }, include: { office: true, options: true } })
      if (!contest) fail(404, 'Vote not found', 'NOT_FOUND')
      if (contest.kind !== 'OFFICE_ELECTION' || !contest.officeId) fail(409, 'Only office elections are certified into terms', 'CERTIFICATION_NOT_APPLICABLE')
      if (contest.status === 'CERTIFIED') {
        const existing = await tx.officeTerm.findUnique({ where: { sourceContestId: contestId } })
        if (existing) return existing
      }
      if (contest.status !== 'FINALIZED') fail(409, 'Only a finalized election may be certified', 'RESULT_NOT_FINALIZED')
      if (contest.creatorUserId === actor.id) fail(403, 'The creator cannot certify this election', 'CREATOR_CONFLICT')
      const actorCampaign = await tx.campaign.findUnique({ where: { ownerId: actor.id }, select: { id: true } })
      if (actorCampaign && contest.options.some((option) => option.campaignId === actorCampaign.id)) fail(403, 'A candidate cannot certify this election', 'CERTIFIER_CONFLICT')
      const snapshot = await tx.contestResultSnapshot.findFirst({ where: { contestId }, orderBy: { generatedAt: 'desc' }, include: { rows: { orderBy: { rank: 'asc' } } } })
      if (!snapshot?.quorumMet) fail(409, 'Quorum was not met', 'QUORUM_NOT_MET')
      const winners = snapshot.rows.filter((row) => row.outcome === 'WINNER')
      if (winners.length !== 1) fail(409, 'A tied or empty result cannot be certified', 'TIE_UNRESOLVED')
      if (!contest.termStartsAt || !contest.termEndsAt) fail(409, 'Term dates are required before certification', 'TERM_INVALID')
      const winnerOption = contest.options.find((option) => option.id === winners[0]!.contestOptionId)!
      if (!winnerOption.campaignId) fail(409, 'An office winner must be a campaign', 'OPTION_TYPE_INVALID')
      const term = await tx.officeTerm.create({
        data: {
          officeId: contest.officeId,
          sourceContestId: contest.id,
          contestOptionId: winnerOption.id,
          campaignId: winnerOption.campaignId,
          resultSnapshotId: snapshot.id,
          campaignSnapshotJson: winnerOption.sourceSnapshotJson as any,
          startsAt: contest.termStartsAt,
          endsAt: contest.termEndsAt,
          status: contest.termStartsAt <= new Date() ? 'ACTIVE' : 'SCHEDULED',
        },
      })
      await tx.contestResultSnapshot.update({ where: { id: snapshot.id }, data: { resultState: 'CERTIFIED', finalizedByUserId: actor.id } })
      await tx.contest.update({ where: { id: contestId }, data: { status: 'CERTIFIED', resultState: 'CERTIFIED', certifierUserId: actor.id, version: { increment: 1 } } })
      await tx.auditEvent.create({ data: {
        actorId: actor.id,
        actorType: 'USER',
        action: 'contest.certified',
        subjectType: 'Contest',
        subjectId: contestId,
        policyVersion: POLICY_VERSION,
        metadataJson: { termId: term.id, snapshotId: snapshot.id },
      } })
      await appendContestRiverEvent(tx, {
        contestId,
        eventType: 'contest.certified',
        resultSnapshotId: snapshot.id,
        termId: term.id,
      })
      return term
    })
  }

  async campaignParticipations(campaignId: string, viewerId?: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true } })
    if (!campaign) fail(404, 'Campaign not found', 'NOT_FOUND')
    const options = await db.contestOption.findMany({ where: { campaignId }, include: { contest: { include: { office: true, categoryTopic: true } } }, orderBy: { createdAt: 'desc' } })

    // Deduplicate contest IDs before calling syncLifecycle. If multiple options
    // belong to the same contest, naively calling sync per-option would trigger
    // the CAS primitive N times for one transition target — N-1 of those calls
    // would hit count === 0 (already transitioned) and burn retry-loop
    // iterations before returning. One sync call per unique contest avoids both
    // the extra queries and the unnecessary retry churn.
    const uniqueContestIds = [...new Set(options.map((o) => o.contestId))]
    const syncResults = await Promise.all(uniqueContestIds.map((id) => this.syncLifecycle(id)))
    const contestById = new Map(syncResults.map((r) => [r.contest.id, r.contest]))

    return {
      data: await Promise.all(options.map(async (option) => {
        const contest = contestById.get(option.contestId)!
        return { contest: await this.toContest(contest, viewerId), option: toOption(option) }
      })),
    }
  }
}
