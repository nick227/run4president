// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listPolls', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /polls', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/polls',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listPolls', 200, res.json())
  })
})

describe('createPoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {"ownerType":"PLATFORM","questions":[{"questionVersionId":"test-value","order":1}]},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createPoll', 201, res.json())
  })
})

describe('getPollBySlug', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /polls/by-slug/{slug}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/polls/by-slug/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getPollBySlug', 200, res.json())
  })
})

describe('getPoll', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /polls/{pollId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/polls/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getPoll', 200, res.json())
  })
})

describe('updatePoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/polls/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PATCH /polls/{pollId}', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/polls/test-value',
      headers: asAuth(testUserId),
      payload: {"version":1},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('updatePoll', 200, res.json())
  })
})

describe('publishPoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/publish' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/publish', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/publish',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('publishPoll', 200, res.json())
  })
})

describe('unpublishPoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/unpublish' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/unpublish', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/unpublish',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('unpublishPoll', 200, res.json())
  })
})

describe('closePoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/close' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/close', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/close',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('closePoll', 200, res.json())
  })
})

describe('voteInlinePoll', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/vote' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/vote', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/vote',
      headers: asAuth(testUserId),
      payload: {"requestId":"xxxxxxxx","valueJson":{}},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('voteInlinePoll', 200, res.json())
  })
})

describe('getPollResults', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /polls/{pollId}/results', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/polls/test-value/results',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getPollResults', 200, res.json())
  })
})

describe('startPollResponse', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/responses' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/responses', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/responses',
      headers: asAuth(testUserId),
      payload: {},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('startPollResponse', 201, res.json())
  })
})

describe('getMyPollResponse', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/polls/test-value/responses/me' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /polls/{pollId}/responses/me', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/polls/test-value/responses/me',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getMyPollResponse', 200, res.json())
  })
})

describe('submitPollAnswer', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/responses/test-value/answers?pollQuestionId=test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/responses/{responseId}/answers', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/responses/test-value/answers?pollQuestionId=test-value',
      headers: asAuth(testUserId),
      payload: {"valueJson":{}},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('submitPollAnswer', 201, res.json())
  })
})

describe('completePollResponse', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/polls/test-value/responses/test-value/complete' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /polls/{pollId}/responses/{responseId}/complete', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/polls/test-value/responses/test-value/complete',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('completePollResponse', 200, res.json())
  })
})
