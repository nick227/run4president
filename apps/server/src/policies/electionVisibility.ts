import type { Prisma } from '@project/db'
import type { PublicReadScopeBuilder } from './publicReadVisibility'

// Legacy Election rows are platform-managed presidential terms and party
// leadership terms. They have no draft, unlisted, or private lifecycle; all
// currently supported states are public records. Party scope controls who may
// cast a ballot, not whether the election may be discovered or inspected.
//
// New user-created office elections are Contest(kind: OFFICE_ELECTION) and
// intentionally use contestVisibleWhere instead of duplicating its policy.
const PUBLIC_ELECTION_STATUSES = [
  'SCHEDULED',
  'OPEN',
  'CLOSED',
  'CERTIFIED',
  'CANCELED',
] as const

export const electionVisibleWhere: PublicReadScopeBuilder<Prisma.ElectionWhereInput> = () => ({
  status: { in: [...PUBLIC_ELECTION_STATUSES] },
})
