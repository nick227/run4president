// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listPosts', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /posts', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/posts',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listPosts', 200, res.json())
  })
})

describe('createPost', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/posts' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /posts', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {"body":"x"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createPost', 201, res.json())
  })
})

describe('getPost', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /posts/{postId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/posts/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getPost', 200, res.json())
  })
})

describe('updatePost', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/posts/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PATCH /posts/{postId}', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/posts/test-value',
      headers: asAuth(testUserId),
      payload: {"version":1},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('updatePost', 200, res.json())
  })
})

describe('deletePost', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/posts/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('DELETE /posts/{postId}', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/posts/test-value',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('deletePost', 200, res.json())
  })
})

describe('getPageBySlug', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /pages/{slug}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/pages/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getPageBySlug', 200, res.json())
  })
})
