// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('getRiver', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/river' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /river', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/river',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getRiver', 200, res.json())
  })
})
