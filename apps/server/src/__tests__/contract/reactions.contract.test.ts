// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listReactions', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /reactions', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/reactions?subjectType=test-value&subjectId=test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listReactions', 200, res.json())
  })
})

describe('createReaction', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/reactions' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /reactions', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/reactions',
      headers: asAuth(testUserId),
      payload: {"subjectType":"test-value","subjectId":"test-value","kind":"test-value"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createReaction', 201, res.json())
  })
})

describe('deleteReaction', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/reactions/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /reactions/{reactionId}', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/reactions/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('deleteReaction', 200, res.json())
  })
})
