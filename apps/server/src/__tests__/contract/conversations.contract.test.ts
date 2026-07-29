// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listConversations', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/conversations' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /conversations', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/conversations',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listConversations', 200, res.json())
  })
})

describe('createConversation', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/conversations' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /conversations', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/conversations',
      headers: asAuth(testUserId),
      payload: {"participantUserIds":["test-value"]},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createConversation', 201, res.json())
  })
})

describe('getConversation', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/conversations/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /conversations/{conversationId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/conversations/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getConversation', 200, res.json())
  })
})

describe('listMessages', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/conversations/test-value/messages' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /conversations/{conversationId}/messages', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/conversations/test-value/messages',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listMessages', 200, res.json())
  })
})

describe('sendMessage', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/conversations/test-value/messages' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /conversations/{conversationId}/messages', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/conversations/test-value/messages',
      headers: asAuth(testUserId),
      payload: {"body":"x"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('sendMessage', 201, res.json())
  })
})

describe('markConversationRead', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/conversations/test-value/read' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /conversations/{conversationId}/read', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/conversations/test-value/read',
      headers: asAuth(testUserId),
      payload: {"upToSequence":"test-value"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('markConversationRead', 200, res.json())
  })
})

describe('blockConversation', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/conversations/test-value/block' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /conversations/{conversationId}/block', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/conversations/test-value/block',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('blockConversation', 200, res.json())
  })
})
