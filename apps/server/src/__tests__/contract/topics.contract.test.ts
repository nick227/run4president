// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listTopics', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /topics', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/topics',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listTopics', 200, res.json())
  })
})

describe('getTopic', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /topics/{topicId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/topics/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getTopic', 200, res.json())
  })
})
