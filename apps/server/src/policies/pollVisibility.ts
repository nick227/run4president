import type { Prisma } from '@project/db'
import type { PublicReadScopeBuilder, PublicReadViewer } from './publicReadVisibility'

const PUBLISHED_POLL_STATUSES = ['SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED'] as const

function publishedPollWhere(viewer: PublicReadViewer): Prisma.PollWhereInput {
  const readableAudience: Prisma.PollWhereInput = viewer
    ? {
        OR: [
          { visibility: 'PUBLIC', audience: 'PUBLIC' },
          { visibility: 'AUTHENTICATED', audience: 'AUTHENTICATED' },
        ],
      }
    : { visibility: 'PUBLIC', audience: 'PUBLIC' }

  return {
    status: { in: [...PUBLISHED_POLL_STATUSES] },
    moderationState: 'CLEAN',
    AND: [readableAudience],
  }
}

// Poll does not model Contest-style UNLISTED or PRIVATE records. Its public
// read boundary is the PUBLIC/AUTHENTICATED audience tier. PARTY_MEMBERS and
// INVITE_ONLY require feature-specific eligibility that the generic read path
// cannot reproduce yet, so only an owning campaign or staff can inspect them.
export const pollVisibleWhere: PublicReadScopeBuilder<Prisma.PollWhereInput> = (viewer, context) => {
  const published = publishedPollWhere(viewer)
  if (context.kind === 'collection') return published
  if (viewer?.role === 'ADMIN' || viewer?.role === 'MODERATOR') return {}
  if (!viewer) return published

  return {
    OR: [
      published,
      { ownerType: 'CAMPAIGN', ownerCampaign: { ownerId: viewer.id } },
    ],
  }
}
