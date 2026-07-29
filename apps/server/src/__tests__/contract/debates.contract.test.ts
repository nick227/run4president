// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listDebateChallenges', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/debate-challenges' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debate-challenges', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listDebateChallenges', 200, res.json())
  })
})

describe('createDebateChallenge', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debate-challenges' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debate-challenges', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: {"inviteeCampaignIds":["test-value"]},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createDebateChallenge', 201, res.json())
  })
})

describe('getDebateChallenge', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/debate-challenges/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debate-challenges/{challengeId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debate-challenges/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebateChallenge', 200, res.json())
  })
})

describe('respondToDebateChallenge', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debate-challenges/test-value/respond' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debate-challenges/{challengeId}/respond', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debate-challenges/test-value/respond',
      headers: asAuth(testUserId),
      payload: {"action":"ACCEPT"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('respondToDebateChallenge', 200, res.json())
  })
})

describe('listDebates', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listDebates', 200, res.json())
  })
})

describe('getDebate', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates/{debateId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebate', 200, res.json())
  })
})

describe('startDebate', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/start' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/start', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/start',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('startDebate', 200, res.json())
  })
})

describe('pauseDebate', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/pause' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/pause', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/pause',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('pauseDebate', 200, res.json())
  })
})

describe('completeDebate', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/complete' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/complete', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/complete',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('completeDebate', 200, res.json())
  })
})

describe('getDebateTranscript', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates/{debateId}/transcript', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates/test-value/transcript',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebateTranscript', 200, res.json())
  })
})
