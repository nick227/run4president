// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listTopics', () => {
  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/topics',
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})

describe('getTopic', () => {
  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/topics/test-value',
      
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
})
