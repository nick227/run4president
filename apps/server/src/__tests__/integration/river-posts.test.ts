import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import {
  asAdmin,
  asAuth,
  buildTestApp,
  testOtherUserId,
  testUserId,
} from '../helpers'
import { RiverWorker } from '../../workers/RiverWorker'

const app = buildTestApp()
const worker = new RiverWorker()

async function createCampaign(ownerId = testUserId, suffix = 'owner') {
  return db.campaign.create({
    data: {
      ownerId,
      handle: `river-${suffix}`,
      publicName: `River ${suffix}`,
      status: 'ACTIVE',
      launchedAt: new Date(),
    },
  })
}

async function createPost(campaignId: string, body: string, visibility = 'PUBLIC') {
  return app.inject({
    method: 'POST',
    url: '/posts',
    headers: asAuth(testUserId),
    payload: { campaignId, body, format: 'SHORT', visibility },
  })
}

describe('persisted posts + River worker (real database)', () => {
  it('persists transactionally, is shared across users, refreshes on edit, rejects stale/duplicate events, and tombstones on delete', async () => {
    const campaign = await createCampaign()
    const created = await createPost(campaign.id, 'A durable campaign update')
    expect(created.statusCode, created.body).toBe(201)
    const post = created.json().data
    expect(post.version).toBe(1)

    const [storedPost, events, deliveries] = await Promise.all([
      db.post.count({ where: { id: post.id } }),
      db.domainEventOutbox.findMany({ where: { entityType: 'Post', entityId: post.id } }),
      db.domainEventDelivery.findMany({
        where: { event: { entityType: 'Post', entityId: post.id }, consumer: 'RIVER' },
      }),
    ])
    expect(storedPost).toBe(1)
    expect(events).toHaveLength(1)
    expect(deliveries).toHaveLength(1)

    await worker.drain()
    const otherUserRiver = await app.inject({
      method: 'GET',
      url: `/river?creatorCampaignId=${campaign.id}&sourceEntityType=Post`,
      headers: asAuth(testOtherUserId),
    })
    expect(otherUserRiver.statusCode, otherUserRiver.body).toBe(200)
    expect(otherUserRiver.json().data).toEqual([
      expect.objectContaining({
        sourceEntityId: post.id,
        renderPayload: expect.objectContaining({ excerpt: 'A durable campaign update' }),
      }),
    ])

    // A separate read through the record endpoint proves this is database
    // state, not the publishing browser's query cache/localStorage.
    const reloaded = await app.inject({ method: 'GET', url: `/posts/${post.id}` })
    expect(reloaded.statusCode, reloaded.body).toBe(200)
    expect(reloaded.json().data.body).toBe('A durable campaign update')

    const stale = await app.inject({
      method: 'PATCH',
      url: `/posts/${post.id}`,
      headers: asAuth(testUserId),
      payload: { version: 99, body: 'stale edit' },
    })
    expect(stale.statusCode).toBe(409)

    const edited = await app.inject({
      method: 'PATCH',
      url: `/posts/${post.id}`,
      headers: asAuth(testUserId),
      payload: { version: 1, body: 'Edited once, same card' },
    })
    expect(edited.statusCode, edited.body).toBe(200)
    expect(edited.json().data.version).toBe(2)
    await worker.drain()

    const projected = await db.riverItem.findUnique({ where: { dedupeKey: `post:${post.id}` } })
    expect(projected?.sourceEntityVersion).toBe(2)
    expect((projected?.renderPayloadJson as any).excerpt).toBe('Edited once, same card')
    expect(await db.riverItem.count({ where: { sourceEntityId: post.id } })).toBe(1)

    // Redeliver the older create event. Aggregate version prevents it from
    // reverting the edited projection even though its delivery is replayed.
    await db.domainEventDelivery.updateMany({
      where: { eventId: events[0]!.id, consumer: 'RIVER' },
      data: { processedAt: null, attempts: 0 },
    })
    await worker.drain()
    const afterDuplicate = await db.riverItem.findUnique({ where: { dedupeKey: `post:${post.id}` } })
    expect(afterDuplicate?.sourceEntityVersion).toBe(2)
    expect((afterDuplicate?.renderPayloadJson as any).excerpt).toBe('Edited once, same card')

    const forbiddenDelete = await app.inject({
      method: 'DELETE',
      url: `/posts/${post.id}`,
      headers: asAuth(testOtherUserId),
    })
    expect(forbiddenDelete.statusCode).toBe(403)

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/posts/${post.id}`,
      headers: asAuth(testUserId),
    })
    expect(deleted.statusCode, deleted.body).toBe(200)
    await worker.drain()

    const tombstone = await db.riverItem.findUnique({ where: { dedupeKey: `post:${post.id}` } })
    expect(tombstone?.sourceEntityVersion).toBe(3)
    expect(tombstone?.moderationState).toBe('REMOVED')

    const riverAfterDelete = await app.inject({
      method: 'GET',
      url: `/river?creatorCampaignId=${campaign.id}&sourceEntityType=Post`,
      headers: asAuth(testOtherUserId),
    })
    expect(riverAfterDelete.json().data).toHaveLength(0)
    expect((await app.inject({ method: 'GET', url: `/posts/${post.id}` })).statusCode).toBe(404)
  })

  it('enforces visibility and removes under-review content through a transactional moderation event', async () => {
    const campaign = await createCampaign()
    const unsupported = await createPost(campaign.id, 'private party post', 'PARTY_MEMBERS')
    expect(unsupported.statusCode).toBe(400)

    const created = await createPost(campaign.id, 'Review this post', 'AUTHENTICATED')
    const post = created.json().data
    await worker.drain()

    const moderationCase = await db.moderationCase.create({
      data: { subjectType: 'POST', subjectId: post.id },
    })
    const action = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${moderationCase.id}/actions`,
      headers: asAdmin(),
      payload: {
        requestId: 'river-hide-post',
        actionType: 'HIDE_CONTENT',
        targetType: 'POST',
        targetId: post.id,
      },
    })
    expect(action.statusCode, action.body).toBe(201)

    const moderatedPost = await db.post.findUnique({ where: { id: post.id } })
    expect(moderatedPost?.moderationState).toBe('UNDER_REVIEW')
    expect(moderatedPost?.version).toBe(2)
    expect(
      await db.domainEventOutbox.count({
        where: { entityType: 'Post', entityId: post.id, eventType: 'PostModerated' },
      }),
    ).toBe(1)

    await worker.drain()
    const river = await app.inject({
      method: 'GET',
      url: `/river?creatorCampaignId=${campaign.id}&sourceEntityType=Post`,
      headers: asAuth(testOtherUserId),
    })
    expect(river.json().data).toHaveLength(0)
  })

  it('records bounded failures and can replay them after repair', async () => {
    const event = await db.domainEventOutbox.create({
      data: {
        eventType: 'PostCreated',
        entityType: 'Post',
        entityId: 'malformed-post',
        entityVersion: 1,
        correlationId: 'malformed-post-event',
        payloadJson: { invalid: true },
        publishedAt: new Date(),
        deliveries: { create: { consumer: 'RIVER' } },
      },
    })

    await worker.runBatch({ maxAttempts: 2 })
    await worker.runBatch({ maxAttempts: 2 })
    await worker.runBatch({ maxAttempts: 2 })
    const failed = await db.domainEventDelivery.findUniqueOrThrow({
      where: { eventId_consumer: { eventId: event.id, consumer: 'RIVER' } },
    })
    expect(failed.processedAt).toBeNull()
    expect(failed.attempts).toBe(2)
    expect(failed.lastError).toContain('Invalid post event payload')

    await db.domainEventOutbox.update({
      where: { id: event.id },
      data: {
        payloadJson: {
          postId: 'malformed-post',
          campaignId: null,
          format: 'SHORT',
          body: 'Repaired',
          visibility: 'PUBLIC',
          moderationState: 'CLEAN',
          deletedAt: null,
          publishedAt: new Date().toISOString(),
          topicIds: [],
        },
      },
    })
    await worker.replayFailures({ entityType: 'Post', entityIds: ['malformed-post'] })
    await worker.drain()

    const repaired = await db.domainEventDelivery.findUniqueOrThrow({
      where: { eventId_consumer: { eventId: event.id, consumer: 'RIVER' } },
    })
    expect(repaired.processedAt).not.toBeNull()
    expect(repaired.lastError).toBeNull()
  })

  it('publishes allowlisted campaign/party lifecycle events and suppresses noisy events without River snapshots', async () => {
    const draft = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'launch-event',
        publicName: 'Launch Event Candidate',
        status: 'DRAFT',
      },
    })
    const launched = await app.inject({
      method: 'POST',
      url: `/campaigns/${draft.id}/launch`,
      headers: asAuth(testUserId),
    })
    expect(launched.statusCode, launched.body).toBe(200)

    const party = await app.inject({
      method: 'POST',
      url: '/parties',
      headers: asAuth(testOtherUserId),
      payload: { name: 'Public Event Party', handle: 'public-event-party' },
    })
    expect(party.statusCode, party.body).toBe(201)

    // Response-level activity is intentionally not a card. Events without
    // an explicit, policy-reviewed `river` snapshot are acknowledged but
    // never projected.
    const noisy = await db.domainEventOutbox.create({
      data: {
        eventType: 'PollResponseCompleted',
        entityType: 'PollResponse',
        entityId: 'response-1',
        entityVersion: 1,
        correlationId: 'noisy-response',
        payloadJson: { pollId: 'poll-1', respondentId: testUserId },
        publishedAt: new Date(),
        deliveries: { create: { consumer: 'RIVER' } },
      },
    })

    await worker.drain()
    const items = await db.riverItem.findMany({ orderBy: { publishedAt: 'desc' } })
    expect(items.map((item) => item.renderKind)).toEqual(
      expect.arrayContaining(['campaign_launched', 'party_created']),
    )
    expect(items.some((item) => item.sourceEntityId === noisy.entityId)).toBe(false)
    const noisyDelivery = await db.domainEventDelivery.findUniqueOrThrow({
      where: { eventId_consumer: { eventId: noisy.id, consumer: 'RIVER' } },
    })
    expect(noisyDelivery.processedAt).not.toBeNull()
  })

  it('uses stable pagination, rejects malformed cursors with 400, and supports scoped rebuild', async () => {
    const campaign = await createCampaign()
    const postIds: string[] = []
    for (const body of ['one', 'two', 'three']) {
      const response = await createPost(campaign.id, body)
      postIds.push(response.json().data.id)
    }
    await worker.drain()

    const first = await app.inject({
      method: 'GET',
      url: `/river?limit=2&creatorCampaignId=${campaign.id}&sourceEntityType=Post`,
      headers: asAuth(testOtherUserId),
    })
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json().data).toHaveLength(2)
    expect(first.json().meta.hasMore).toBe(true)

    const second = await app.inject({
      method: 'GET',
      url: `/river?limit=2&creatorCampaignId=${campaign.id}&sourceEntityType=Post&cursor=${encodeURIComponent(first.json().meta.nextCursor)}`,
      headers: asAuth(testOtherUserId),
    })
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json().data).toHaveLength(1)
    expect(
      new Set([...first.json().data, ...second.json().data].map((item: any) => item.sourceEntityId)).size,
    ).toBe(3)

    const malformed = Buffer.from(JSON.stringify({ createdAt: 'not-a-date' })).toString('base64url')
    const badCursor = await app.inject({
      method: 'GET',
      url: `/river?cursor=${malformed}`,
      headers: asAuth(testOtherUserId),
    })
    expect(badCursor.statusCode).toBe(400)
    expect(badCursor.json().code).toBe('VALIDATION_FAILED')

    await db.riverItem.deleteMany({ where: { sourceEntityType: 'Post' } })
    await worker.rebuildPosts([postIds[0]!])
    expect(await db.riverItem.count({ where: { sourceEntityType: 'Post' } })).toBe(1)
    expect(
      await db.riverItem.findUnique({ where: { dedupeKey: `post:${postIds[0]}` } }),
    ).not.toBeNull()
  })
})
