// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listCampaignEndorsements', () => {
  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns/test-value/endorsements',
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('createEndorsement', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns/test-value/endorsements' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns/test-value/endorsements',
      headers: asAuth(testUserId),
      payload: {"endorserType":"USER","campaignId":"test-value"},
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('revokeEndorsement', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/endorsements/test-value' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/endorsements/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})
