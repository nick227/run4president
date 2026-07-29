// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listCampaigns', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /campaigns', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listCampaigns', 200, res.json())
  })
})

describe('createCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /campaigns', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns',
      headers: asAuth(testUserId),
      payload: {"publicName":"x"},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('createCampaign', 201, res.json())
  })
})

describe('getCampaignByHandle', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /profiles/{handle}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/profiles/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getCampaignByHandle', 200, res.json())
  })
})

describe('getCampaign', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /campaigns/{campaignId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getCampaign', 200, res.json())
  })
})

describe('updateCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/campaigns/test-value' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('PATCH /campaigns/{campaignId}', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/campaigns/test-value',
      headers: asAuth(testUserId),
      payload: {"version":1},
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('updateCampaign', 200, res.json())
  })
})

describe('launchCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns/test-value/launch' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /campaigns/{campaignId}/launch', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns/test-value/launch',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('launchCampaign', 200, res.json())
  })
})

describe('suspendCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns/test-value/suspend' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /campaigns/{campaignId}/suspend', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns/test-value/suspend',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('suspendCampaign', 200, res.json())
  })
})

describe('resumeCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns/test-value/resume' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /campaigns/{campaignId}/resume', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns/test-value/resume',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('resumeCampaign', 200, res.json())
  })
})

describe('withdrawCampaign', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/campaigns/test-value/withdraw' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /campaigns/{campaignId}/withdraw', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/campaigns/test-value/withdraw',
      headers: asAuth(testUserId),
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('withdrawCampaign', 200, res.json())
  })
})

describe('getCampaignTransparencyRecord', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /campaigns/{campaignId}/record', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns/test-value/record',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getCampaignTransparencyRecord', 200, res.json())
  })
})

describe('listCampaignPosts', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /campaigns/{campaignId}/posts', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns/test-value/posts',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listCampaignPosts', 200, res.json())
  })
})

describe('listCampaignPollResponses', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /campaigns/{campaignId}/poll-responses', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns/test-value/poll-responses',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listCampaignPollResponses', 200, res.json())
  })
})
