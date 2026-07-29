// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('register', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /auth/register', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {"email":"test@example.com","password":"xxxxxxxx"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('register', 201, res.json())
  })
})

describe('login', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /auth/login', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {"email":"test@example.com","password":"test-value"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('login', 200, res.json())
  })
})

describe('logout', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/logout' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /auth/logout', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('logout', 200, res.json())
  })
})

describe('getCurrentUser', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/auth/me' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /auth/me', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getCurrentUser', 200, res.json())
  })
})

describe('deleteCurrentUser', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/auth/me' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /auth/me', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/auth/me',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('deleteCurrentUser', 200, res.json())
  })
})

describe('requestAccountRecovery', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /auth/recover', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/recover',
      payload: {"email":"test@example.com"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('requestAccountRecovery', 200, res.json())
  })
})

describe('confirmAccountRecovery', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /auth/recover/confirm', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/recover/confirm',
      payload: {"token":"test-value","newPassword":"xxxxxxxx"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('confirmAccountRecovery', 200, res.json())
  })
})
