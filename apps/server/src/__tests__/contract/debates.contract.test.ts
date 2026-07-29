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
      payload: {"inviteeCampaignIds":["test-value"],"title":"x","durationMinutes":5,"thumbnailMediaId":"test-value"},
      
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

describe('cancelDebate', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/cancel' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/cancel', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/cancel',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('cancelDebate', 200, res.json())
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

describe('sendDebateMessage', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/messages' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/messages', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/messages',
      headers: asAuth(testUserId),
      payload: {"body":"x"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('sendDebateMessage', 201, res.json())
  })
})

describe('getDebateEvents', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/debates/test-value/events' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates/{debateId}/events', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates/test-value/events',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebateEvents', 200, res.json())
  })
})

describe('removeDebateMessage', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/debates/test-value/messages/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /debates/{debateId}/messages/{messageId}', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/debates/test-value/messages/test-value',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('removeDebateMessage', 200, res.json())
  })
})

describe('muteDebateParticipant', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/participants/test-value/mute' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/participants/{campaignId}/mute', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/participants/test-value/mute',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('muteDebateParticipant', 200, res.json())
  })
})

describe('unmuteDebateParticipant', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/participants/test-value/unmute' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/participants/{campaignId}/unmute', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/participants/test-value/unmute',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('unmuteDebateParticipant', 200, res.json())
  })
})

describe('removeDebateParticipant', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/participants/test-value/remove' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/participants/{campaignId}/remove', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/participants/test-value/remove',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('removeDebateParticipant', 200, res.json())
  })
})

describe('submitDebateReaction', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/reactions' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/reactions', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/reactions',
      headers: asAuth(testUserId),
      payload: {"kind":"test-value"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('submitDebateReaction', 200, res.json())
  })
})

describe('getDebateReports', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/debates/test-value/reports' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates/{debateId}/reports', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates/test-value/reports',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebateReports', 200, res.json())
  })
})

describe('advanceDebateRound', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/rounds/next' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/rounds/next', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/rounds/next',
      headers: asAdmin(),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('advanceDebateRound', 200, res.json())
  })
})

describe('startDebateRoundTimer', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/timer/start' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/timer/start', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/timer/start',
      headers: asAdmin(),
      payload: {"duration":1},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('startDebateRoundTimer', 200, res.json())
  })
})

describe('castDebateAudienceVote', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/debates/test-value/vote' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /debates/{debateId}/vote', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/debates/test-value/vote',
      headers: asAuth(testUserId),
      payload: {"campaignId":"test-value"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('castDebateAudienceVote', 200, res.json())
  })
})

describe('getDebateResults', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /debates/{debateId}/results', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/debates/test-value/results',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getDebateResults', 200, res.json())
  })
})
