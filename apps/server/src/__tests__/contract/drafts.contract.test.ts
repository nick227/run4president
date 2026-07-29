// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listDrafts', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/drafts' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/drafts',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('saveDraft', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/drafts' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/drafts',
      headers: asAuth(testUserId),
      payload: {"context":"ONBOARDING","revisionId":"test-value","state":{}},
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('getDraft', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/drafts/test-value' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/drafts/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('discardDraft', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/drafts/test-value' })
    expect(res.statusCode).toBe(401)
  })

  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/drafts/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})
