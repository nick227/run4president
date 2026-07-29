// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listQuestions', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/questions' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /questions', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/questions',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listQuestions', 200, res.json())
  })
})

describe('createQuestion', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/questions' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/questions',
      headers: asAdmin(),
      payload: {"wording":"x","answerType":"SINGLE_CHOICE"},
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('getQuestion', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/questions/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /questions/{questionId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/questions/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getQuestion', 200, res.json())
  })
})

describe('updateQuestionStatus', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/questions/test-value/status' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/questions/test-value/status',
      headers: asAdmin(),
      payload: {"status":"DRAFT"},
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})
