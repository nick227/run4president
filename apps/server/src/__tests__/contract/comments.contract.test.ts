// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listComments', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /comments', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/comments?subjectType=POST&subjectId=test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listComments', 200, res.json())
  })
})

describe('createComment', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/comments' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /comments', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/comments',
      headers: asAuth(testUserId),
      payload: {"subjectType":"POST","subjectId":"test-value","body":"x"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createComment', 201, res.json())
  })
})

describe('deleteComment', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/comments/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /comments/{commentId}', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/comments/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('deleteComment', 200, res.json())
  })
})
