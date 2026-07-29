import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { buildTestApp } from '../helpers'

const app = buildTestApp()

describe('public poll records', () => {
  it('loads a public poll by slug without an authenticated user', async () => {
    const poll = await db.poll.create({
      data: {
        ownerType: 'PLATFORM',
        slug: 'public-poll',
        purpose: 'Public poll',
        status: 'ACTIVE',
        visibility: 'PUBLIC',
        audience: 'PUBLIC',
      },
    })

    const response = await app.inject({
      method: 'GET',
      url: '/polls/by-slug/public-poll',
    })

    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().data).toMatchObject({
      id: poll.id,
      slug: 'public-poll',
      status: 'ACTIVE',
    })
  })
})
