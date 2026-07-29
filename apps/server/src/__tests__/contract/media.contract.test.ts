// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('createMediaUpload', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/media/uploads' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /media/uploads', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/media/uploads',
      headers: asAuth(testUserId),
      payload: {"kind":"IMAGE","filename":"test-value","contentType":"test-value"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createMediaUpload', 201, res.json())
  })
})

describe('getMedia', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /media/{mediaId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/media/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getMedia', 200, res.json())
  })
})

describe('removeMedia', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/media/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /media/{mediaId}', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/media/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('removeMedia', 200, res.json())
  })
})

describe('uploadMediaContent', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PUT', url: '/media/test-value/content' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PUT /media/{mediaId}/content', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/media/test-value/content',
      headers: asAuth(testUserId),
      payload: {"contentBase64":"x","contentType":"test-value"},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('uploadMediaContent', 200, res.json())
  })
})

describe('getMediaContent', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /media/{mediaId}/content', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/media/test-value/content',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getMediaContent', 200, res.json())
  })
})

describe('completeMediaUpload', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/media/test-value/complete' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /media/{mediaId}/complete', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/media/test-value/complete',
      headers: asAuth(testUserId),
      payload: {},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('completeMediaUpload', 200, res.json())
  })
})
