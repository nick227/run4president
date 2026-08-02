import type { Prisma } from '@project/db'
import type { PublicReadScopeBuilder } from './publicReadVisibility'

type ContestPublicVisibility = {
  status: string
  visibility: string
}

const PUBLIC_DISCOVERY_POLICY = {
  excludedStatus: 'DRAFT',
  visibility: 'PUBLIC',
} as const

/** Shared collection/discovery policy used by public reads and projections. */
export function isContestPubliclyDiscoverable(contest: ContestPublicVisibility) {
  return contest.status !== PUBLIC_DISCOVERY_POLICY.excludedStatus
    && contest.visibility === PUBLIC_DISCOVERY_POLICY.visibility
}

export const contestVisibleWhere: PublicReadScopeBuilder<Prisma.ContestWhereInput> = (viewer, context) => {
  const publishedPublic: Prisma.ContestWhereInput = {
    status: { not: PUBLIC_DISCOVERY_POLICY.excludedStatus },
    visibility: context.kind === 'collection'
      ? PUBLIC_DISCOVERY_POLICY.visibility
      : { in: [PUBLIC_DISCOVERY_POLICY.visibility, 'UNLISTED'] },
  }
  if (context.kind === 'collection') return publishedPublic
  if (viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR') return {}
  if (!viewer) return publishedPublic

  return {
    OR: [
      publishedPublic,
      { creatorUserId: viewer.id },
      { options: { some: { campaign: { ownerId: viewer.id } } } },
    ],
  }
}
