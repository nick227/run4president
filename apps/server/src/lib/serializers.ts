// Shapes DB rows into the public API contract — strips fields that must
// never leave the server (passwordHash, tokenHash, restricted trust/risk
// JSON) and flattens relations the spec expects as plain ids.

type UserRow = {
  id: string
  email: string
  role: string
  isVerified: boolean
  suspendedAt: Date | null
  createdAt: Date
  campaign?: { id: string; handle: string } | null
}

export function toPublicUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    campaignId: user.campaign?.id ?? null,
    campaignHandle: user.campaign?.handle ?? null,
    suspendedAt: user.suspendedAt,
    createdAt: user.createdAt,
  }
}
