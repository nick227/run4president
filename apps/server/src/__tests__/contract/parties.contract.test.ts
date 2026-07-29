// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listParties', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /parties', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/parties',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listParties', 200, res.json())
  })
})

describe('createParty', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/parties' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /parties', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/parties',
      headers: asAuth(testUserId),
      payload: {"name":"x","handle":"xxx"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createParty', 201, res.json())
  })
})

describe('getParty', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /parties/{partyId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/parties/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getParty', 200, res.json())
  })
})

describe('updateParty', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/parties/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PATCH /parties/{partyId}', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/parties/test-value',
      headers: asAuth(testUserId),
      payload: {"version":1},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('updateParty', 200, res.json())
  })
})

describe('listPartyMemberships', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/parties/test-value/memberships' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /parties/{partyId}/memberships', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/parties/test-value/memberships',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listPartyMemberships', 200, res.json())
  })
})

describe('joinParty', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/parties/test-value/memberships' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /parties/{partyId}/memberships', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/parties/test-value/memberships',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('joinParty', 201, res.json())
  })
})

describe('leaveParty', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/parties/test-value/memberships/me' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /parties/{partyId}/memberships/me', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/parties/test-value/memberships/me',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('leaveParty', 200, res.json())
  })
})

describe('updatePartyMembership', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/parties/test-value/memberships/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PATCH /parties/{partyId}/memberships/{userId}', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/parties/test-value/memberships/test-value',
      headers: asAuth(testUserId),
      payload: {},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('updatePartyMembership', 200, res.json())
  })
})
