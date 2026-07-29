// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listModerationCases', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/moderation/cases' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /moderation/cases', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/moderation/cases',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listModerationCases', 200, res.json())
  })
})

describe('getModerationCase', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/moderation/cases/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /moderation/cases/{caseId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/moderation/cases/test-value',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getModerationCase', 200, res.json())
  })
})

describe('createModerationAction', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/moderation/cases/test-value/actions' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /moderation/cases/{caseId}/actions', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/moderation/cases/test-value/actions',
      headers: asAdmin(),
      payload: {"actionType":"WARN","targetType":"test-value","targetId":"test-value"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createModerationAction', 201, res.json())
  })
})
