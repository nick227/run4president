import { db } from '@project/db'
import { createHash } from 'crypto'

// Session.tokenHash is a hash at rest (schema review round 1, item 11 — "a
// DB leak must not expose active bearer tokens"). The raw token only ever
// exists in the client's cookie/header; we hash it the same way on every
// request and look up by hash, never by the raw value.
export function hashToken(rawToken: string) {
  return createHash('sha256').update(rawToken).digest('hex')
}

export async function bearerAuth(request: any, _reply: any, _params: any) {
  const rawToken =
    request.cookies?.token ??
    request.headers.authorization?.replace('Bearer ', '')

  if (!rawToken) throw { statusCode: 401, message: 'Unauthorized' }

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: { include: { campaign: { select: { id: true, handle: true } } } } },
  })

  if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.deletedAt) {
    throw { statusCode: 401, message: 'Session expired' }
  }

  if (session.user.suspendedAt) {
    throw { statusCode: 403, message: 'Account suspended' }
  }

  // Advisory only — never gates authorization, just observability.
  db.session
    .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
    .catch(() => {})

  request.user = session.user
}

// A handful of read routes (e.g. GET /polls/{pollId}) declare security:[] so
// guests can reach genuinely public content — but openapi-glue never invokes
// a securityHandler for security:[] operations, even when the caller *did*
// send a valid session cookie. Without this, `request.user` would be
// undefined there regardless of whether the caller is logged in, breaking
// any "readable by PUBLIC, or by an authenticated owner/AUTHENTICATED-tier
// caller" check those services make. Registered as a global onRequest hook
// (index.ts) so it runs before glue's per-route security handlers and never
// throws — an absent/invalid token just means an anonymous request, not a
// failure.
export async function softAuth(request: any) {
  const rawToken =
    request.cookies?.token ??
    request.headers.authorization?.replace('Bearer ', '')
  if (!rawToken) return

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: { include: { campaign: { select: { id: true, handle: true } } } } },
  })
  if (!session || session.revokedAt || session.expiresAt < new Date()) return
  if (session.user.deletedAt || session.user.suspendedAt) return

  request.user = session.user
}

// adminAuth = bearerAuth + role check. Spec description: "ADMIN/MODERATOR"
// both pass — moderation queue and question-bank editorial actions are
// MODERATOR-reachable, not ADMIN-only.
export async function adminAuth(request: any, reply: any, params: any) {
  await bearerAuth(request, reply, params)
  if (request.user.role !== 'ADMIN' && request.user.role !== 'MODERATOR') {
    throw { statusCode: 403, message: 'Forbidden' }
  }
}
