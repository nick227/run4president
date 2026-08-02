import { db, RIVER_RENDER_KIND, type Prisma } from '@project/db'
import { isContestPubliclyDiscoverable } from '../policies/contestVisibility'
import {
  appendRiverDomainEvent,
  buildLifecycleRiverSnapshot,
  type PublicRiverSnapshot,
  type RiverLifecycleState,
} from './DomainEventService'

const PUBLIC_TYPES = {
  OFFICE_ELECTION: 'ELECTION',
  PREFERENCE: 'CHOICE',
  RANKING: 'RANKING',
  AWARD: 'AWARD',
} as const

type ContestStatus = Prisma.ContestGetPayload<Record<string, never>>['status']
type ContestKind = Prisma.ContestGetPayload<Record<string, never>>['kind']

export type ContestRiverResult = {
  snapshotId: string
  finalizedAt: string
  ballotsCast: number
  quorumMet: boolean
  tied: boolean
  winner: {
    contestOptionId: string
    campaignId: string | null
    label: string
    voteCount: number
  } | null
}

export type ContestRiverRenderPayloadV1 = {
  schemaVersion: 1
  lifecycleState: RiverLifecycleState
  publicType: (typeof PUBLIC_TYPES)[ContestKind]
  title: string
  excerpt: string | null
  startsAt: string | null
  endedAt: string | null
  contestId: string
  contestKind: ContestKind
  contestStatus: ContestStatus
  resultState: string
  categoryId: string
  categorySlug: string
  categoryName: string
  officeTitle: string | null
  electorateType: string
  eligibleOptionCount: number
  creatorDisplayName: string | null
  creatorAvatarUrl: string | null
  result: ContestRiverResult | null
  certification: {
    termId: string
    certifiedAt: string
  } | null
}

export type ContestProjectionSource = {
  id: string
  kind: ContestKind
  status: ContestStatus
  visibility: string
  title: string
  description: string | null
  resultState: string
  electorateType: string
  electoratePartyId: string | null
  publishedAt: Date | null
  createdAt: Date
  votingStartAt: Date
  votingEndAt: Date
  categoryTopic: { id: string; slug: string; name: string }
  office: { title: string } | null
  creator: {
    campaign: {
      id: string
      publicName: string
      status: string
      portraitMedia: { url: string | null; thumbnailUrl: string | null } | null
    } | null
  }
}

type ResultSource = {
  id: string
  finalizedAt: Date | null
  generatedAt: Date
  ballotsCast: number
  quorumMet: boolean
  rows: Array<{
    outcome: string
    voteCount: number
    option: { id: string; campaignId: string | null; label: string }
  }>
} | null

type TermSource = { id: string; createdAt: Date } | null

function lifecycleState(status: ContestStatus): RiverLifecycleState {
  if (status === 'OPEN') return 'ACTIVE'
  if (status === 'CANCELED') return 'CANCELED'
  if (['UNDER_REVIEW', 'FINALIZED', 'CERTIFIED', 'ARCHIVED'].includes(status)) return 'PAST'
  return 'UPCOMING'
}

export function buildContestRiverProjection(input: {
  contest: ContestProjectionSource
  eligibleOptionCount: number
  result: ResultSource
  term: TermSource
}): PublicRiverSnapshot {
  const { contest, eligibleOptionCount, result, term } = input
  const activeCampaign = contest.creator.campaign?.status === 'ACTIVE'
    ? contest.creator.campaign
    : null
  const tied = Boolean(result?.rows.some((row) => row.outcome === 'TIED'))
  const winners = result?.rows.filter((row) => row.outcome === 'WINNER') ?? []
  const winningRow = !tied && winners.length === 1 ? winners[0]! : null
  const resultPayload: ContestRiverResult | null = result
    ? {
        snapshotId: result.id,
        finalizedAt: (result.finalizedAt ?? result.generatedAt).toISOString(),
        ballotsCast: result.ballotsCast,
        quorumMet: result.quorumMet,
        tied,
        winner: winningRow
          ? {
              contestOptionId: winningRow.option.id,
              campaignId: winningRow.option.campaignId,
              label: winningRow.option.label,
              voteCount: winningRow.voteCount,
            }
          : null,
      }
    : null

  return buildLifecycleRiverSnapshot({
    sourceEntityType: 'Contest',
    sourceEntityId: contest.id,
    lifecycleState: lifecycleState(contest.status),
    creatorType: activeCampaign ? 'CAMPAIGN' : 'SYSTEM',
    creatorCampaignId: activeCampaign?.id ?? null,
    partyId: contest.electoratePartyId,
    publishedAt: contest.publishedAt ?? contest.createdAt,
    visibility: 'PUBLIC',
    title: contest.title,
    excerpt: contest.description,
    startsAt: contest.votingStartAt,
    endedAt: ['UNDER_REVIEW', 'FINALIZED', 'CERTIFIED', 'ARCHIVED'].includes(contest.status)
      ? contest.votingEndAt
      : null,
    topicIds: [contest.categoryTopic.id],
    suppressed: !isContestPubliclyDiscoverable(contest),
    renderKind: RIVER_RENDER_KIND.contest,
    payload: {
      publicType: PUBLIC_TYPES[contest.kind],
      contestId: contest.id,
      contestKind: contest.kind,
      contestStatus: contest.status,
      resultState: contest.resultState,
      categoryId: contest.categoryTopic.id,
      categorySlug: contest.categoryTopic.slug,
      categoryName: contest.categoryTopic.name,
      officeTitle: contest.office?.title ?? null,
      electorateType: contest.electorateType,
      eligibleOptionCount,
      creatorDisplayName: activeCampaign?.publicName ?? null,
      creatorAvatarUrl: activeCampaign?.portraitMedia?.thumbnailUrl ?? activeCampaign?.portraitMedia?.url ?? null,
      result: resultPayload,
      certification: term ? { termId: term.id, certifiedAt: term.createdAt.toISOString() } : null,
    } satisfies Omit<ContestRiverRenderPayloadV1, 'schemaVersion' | 'lifecycleState' | 'title' | 'excerpt' | 'startsAt' | 'endedAt'>,
  })
}

export async function appendContestRiverEvent(
  tx: any,
  input: { contestId: string; eventType: string; resultSnapshotId?: string; termId?: string },
) {
  const [contest, eligibleOptionCount, selectedResult, selectedTerm] = await Promise.all([
    tx.contest.findUniqueOrThrow({
      where: { id: input.contestId },
      include: {
        office: true,
        categoryTopic: true,
        creator: { include: { campaign: { include: { portraitMedia: true } } } },
      },
    }),
    tx.contestOption.count({
      where: {
        contestId: input.contestId,
        admissionStatus: 'ELIGIBLE',
        consentStatus: { in: ['ACCEPTED', 'NOT_REQUIRED'] },
      },
    }),
    input.resultSnapshotId
      ? tx.contestResultSnapshot.findUnique({
          where: { id: input.resultSnapshotId },
          include: { rows: { include: { option: true }, orderBy: { rank: 'asc' } } },
        })
      : tx.contestResultSnapshot.findFirst({
          where: { contestId: input.contestId },
          include: { rows: { include: { option: true }, orderBy: { rank: 'asc' } } },
          orderBy: { generatedAt: 'desc' },
        }),
    input.termId
      ? tx.officeTerm.findUnique({ where: { id: input.termId } })
      : tx.officeTerm.findUnique({ where: { sourceContestId: input.contestId } }),
  ])

  return appendRiverDomainEvent(tx, {
    eventType: input.eventType,
    entityType: 'Contest',
    entityId: contest.id,
    entityVersion: contest.version,
    river: buildContestRiverProjection({
      contest,
      eligibleOptionCount,
      result: selectedResult,
      term: selectedTerm,
    }),
  })
}

/**
 * Enqueue authoritative, strictly newer snapshots before River rebuilds.
 * Historical payload replay alone cannot repair stale attribution.
 */
export async function enqueueContestRebuildSnapshots(entityIds?: string[]) {
  const contests = await db.contest.findMany({
    where: entityIds?.length ? { id: { in: entityIds } } : undefined,
    select: { id: true },
  })
  for (const contest of contests) {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`contest:lifecycle:${contest.id}`}))`
      await tx.contest.update({ where: { id: contest.id }, data: { version: { increment: 1 } } })
      await tx.auditEvent.create({ data: {
        actorId: null,
        actorType: 'SYSTEM',
        action: 'contest.river.rebuilt',
        subjectType: 'Contest',
        subjectId: contest.id,
        policyVersion: 'contest-v1',
        metadataJson: {},
      } })
      await appendContestRiverEvent(tx, { contestId: contest.id, eventType: 'contest.river.rebuilt' })
    })
  }
}
