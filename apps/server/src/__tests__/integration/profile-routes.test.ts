import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { asAuth, buildTestApp, testUserId } from '../helpers'

const app = buildTestApp()

describe('public profile routes', () => {
  it('resolves a campaign by handle and exposes the handle to its owner session', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'friendly-profile',
        publicName: 'Friendly Profile',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })

    const publicResponse = await app.inject({
      method: 'GET',
      url: '/profiles/friendly-profile',
    })
    expect(publicResponse.statusCode, publicResponse.body).toBe(200)
    expect(publicResponse.json().data).toMatchObject({
      id: campaign.id,
      handle: 'friendly-profile',
      publicName: 'Friendly Profile',
    })

    const meResponse = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: asAuth(testUserId),
    })
    expect(meResponse.statusCode, meResponse.body).toBe(200)
    expect(meResponse.json().data).toMatchObject({
      campaignId: campaign.id,
      campaignHandle: 'friendly-profile',
    })
  })

  it('shows only public, non-page posts on an unauthenticated profile', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'public-posts',
        publicName: 'Public Posts',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    await db.post.createMany({
      data: [
        {
          authorType: 'CAMPAIGN',
          campaignId: campaign.id,
          format: 'SHORT',
          body: 'Visible update',
          visibility: 'PUBLIC',
        },
        {
          authorType: 'CAMPAIGN',
          campaignId: campaign.id,
          format: 'SHORT',
          body: 'Members only',
          visibility: 'AUTHENTICATED',
        },
        {
          authorType: 'CAMPAIGN',
          campaignId: campaign.id,
          format: 'PAGE',
          title: 'Hidden page',
          slug: 'hidden-page',
          body: 'Not profile activity',
          visibility: 'PUBLIC',
        },
      ],
    })

    const response = await app.inject({
      method: 'GET',
      url: `/campaigns/${campaign.id}/posts`,
    })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().data).toEqual([
      expect.objectContaining({ body: 'Visible update', format: 'SHORT' }),
    ])
  })
})
