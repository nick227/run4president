import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { testUserId } from '../helpers'
import { bearerAuth, hashToken, softAuth } from '../../plugins/security'

// Exercises the real production security handlers directly (not the test
// harness's simplified "Bearer <userId>" stand-in) — softAuth backs every
// security:[] route (e.g. GET /polls/{pollId}) and must degrade to
// anonymous for anything short of a genuinely valid session, while
// bearerAuth (required auth) must reject the exact same inputs with 401.
// See plugins/security.ts's own comment on softAuth for the rationale.

function fakeRequest(token?: string) {
  return { cookies: token ? { token } : {}, headers: {} } as any
}

async function createSession(overrides: Partial<{
  rawToken: string
  expiresAt: Date
  revokedAt: Date | null
  userDeletedAt: Date | null
  userSuspendedAt: Date | null
}> = {}) {
  const rawToken = overrides.rawToken ?? crypto.randomUUID()
  if (overrides.userDeletedAt || overrides.userSuspendedAt) {
    await db.user.update({
      where: { id: testUserId },
      data: { deletedAt: overrides.userDeletedAt, suspendedAt: overrides.userSuspendedAt },
    })
  }
  await db.session.create({
    data: {
      userId: testUserId,
      tokenHash: hashToken(rawToken),
      expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60_000),
      revokedAt: overrides.revokedAt ?? null,
    },
  })
  return rawToken
}

describe('softAuth (best-effort, security:[] routes)', () => {
  it('leaves request.user unset when no credential is supplied, without throwing', async () => {
    const request = fakeRequest()
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('leaves request.user unset for a malformed/unrecognized token, without throwing', async () => {
    const request = fakeRequest('this-is-not-a-real-session-token')
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('leaves request.user unset for an expired session, without throwing', async () => {
    const rawToken = await createSession({ expiresAt: new Date(Date.now() - 1000) })
    const request = fakeRequest(rawToken)
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('leaves request.user unset for a revoked session, without throwing', async () => {
    const rawToken = await createSession({ revokedAt: new Date() })
    const request = fakeRequest(rawToken)
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('leaves request.user unset for a suspended user, without throwing', async () => {
    const rawToken = await createSession({ userSuspendedAt: new Date() })
    const request = fakeRequest(rawToken)
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('leaves request.user unset for a deleted user, without throwing', async () => {
    const rawToken = await createSession({ userDeletedAt: new Date() })
    const request = fakeRequest(rawToken)
    await expect(softAuth(request)).resolves.toBeUndefined()
    expect(request.user).toBeUndefined()
  })

  it('sets request.user for a genuinely valid session', async () => {
    const rawToken = await createSession()
    const request = fakeRequest(rawToken)
    await softAuth(request)
    expect(request.user?.id).toBe(testUserId)
  })
})

describe('bearerAuth (required auth) rejects the exact same non-credentials that softAuth tolerates', () => {
  it('401s with no credential', async () => {
    await expect(bearerAuth(fakeRequest(), {}, {})).rejects.toMatchObject({ statusCode: 401 })
  })

  it('401s on a malformed/unrecognized token', async () => {
    await expect(bearerAuth(fakeRequest('garbage'), {}, {})).rejects.toMatchObject({ statusCode: 401 })
  })

  it('401s on an expired session', async () => {
    const rawToken = await createSession({ expiresAt: new Date(Date.now() - 1000) })
    await expect(bearerAuth(fakeRequest(rawToken), {}, {})).rejects.toMatchObject({ statusCode: 401 })
  })

  it('401s on a revoked session', async () => {
    const rawToken = await createSession({ revokedAt: new Date() })
    await expect(bearerAuth(fakeRequest(rawToken), {}, {})).rejects.toMatchObject({ statusCode: 401 })
  })

  it('403s on a suspended user (session itself is otherwise valid)', async () => {
    const rawToken = await createSession({ userSuspendedAt: new Date() })
    await expect(bearerAuth(fakeRequest(rawToken), {}, {})).rejects.toMatchObject({ statusCode: 403 })
  })
})
