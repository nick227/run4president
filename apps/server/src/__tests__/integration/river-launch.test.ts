import { describe, expect, it, afterEach } from 'vitest'
import { db, RIVER_RENDER_KIND } from '@project/db'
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

afterEach(async () => {
  await worker.stop()
})

describe.sequential('River launch gate (live emitters)', () => {
  it('projects SHORT, STORY, poll, campaign launch, party, debate; removes on delete; resumes pending after drain', async () => {
    const healthBefore = await worker.getHealth()
    expect(healthBefore).toMatchObject({
      polling: false,
      pending: expect.any(Number),
      failed: expect.any(Number),
    })

    const draft = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: `launch-gate-${Date.now()}`,
        publicName: 'Launch Gate Candidate',
        slogan: 'Chronological River',
        status: 'DRAFT',
      },
    })
    const launched = await app.inject({
      method: 'POST',
      url: `/campaigns/${draft.id}/launch`,
      headers: asAuth(testUserId),
    })
    expect(launched.statusCode, launched.body).toBe(200)
    await worker.drain()
    const launchCard = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `campaign:${draft.id}:launched` },
    })
    expect(launchCard.renderKind).toBe(RIVER_RENDER_KIND.campaignLaunched)
    expect(launchCard.publishedAt.toISOString()).toBe(launched.json().data.launchedAt)

    const short = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: { campaignId: draft.id, body: 'Short live river post', format: 'SHORT' },
    })
    expect(short.statusCode, short.body).toBe(201)
    const shortId = short.json().data.id
    const shortPublishedAt = short.json().data.createdAt
    await worker.drain()
    const shortCard = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `post:${shortId}` } })
    expect(shortCard.renderKind).toBe(RIVER_RENDER_KIND.postShort)
    expect(shortCard.publishedAt.toISOString()).toBe(shortPublishedAt)

    const group = await db.topic.create({ data: { slug: 'blog-categories', name: 'Blog categories' } })
    const news = await db.topic.create({
      data: { slug: 'blog-news', name: 'News', parentId: group.id },
    })
    const image = await db.media.create({
      data: {
        ownerId: testUserId,
        kind: 'IMAGE',
        status: 'READY',
        url: '/media/launch-story/content',
        thumbnailUrl: '/media/launch-story/content',
      },
    })
    const story = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: draft.id,
        format: 'STORY',
        title: 'Live story for River',
        body: 'Story body for projection smoke.',
        mediaIds: [image.id],
        thumbnailMediaId: image.id,
        categoryTopicId: news.id,
      },
    })
    expect(story.statusCode, story.body).toBe(201)
    const storyId = story.json().data.id
    await worker.drain()
    const storyCard = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `post:${storyId}` } })
    expect(storyCard.renderKind).toBe(RIVER_RENDER_KIND.postStory)
    expect(storyCard.renderPayloadJson).toMatchObject({
      postFormat: 'STORY',
      title: 'Live story for River',
      categoryName: 'News',
      mediaThumbnailUrl: '/media/launch-story/content',
      mediaUrl: '/media/launch-story/content',
      mediaKind: 'image',
    })

    // Story card is visible on the chronological river with media payload intact
    const storyOnRiver = await app.inject({
      method: 'GET',
      url: `/river?renderKind=${RIVER_RENDER_KIND.postStory}`,
      headers: asAuth(testUserId),
    })
    expect(storyOnRiver.statusCode, storyOnRiver.body).toBe(200)
    expect(storyOnRiver.json().data).toEqual([
      expect.objectContaining({
        sourceEntityId: storyId,
        renderKind: RIVER_RENDER_KIND.postStory,
        renderPayload: expect.objectContaining({
          title: 'Live story for River',
          mediaThumbnailUrl: '/media/launch-story/content',
        }),
      }),
    ])

    const party = await app.inject({
      method: 'POST',
      url: '/parties',
      headers: asAuth(testUserId),
      payload: {
        name: `River Party ${Date.now()}`,
        handle: `river-party-${Date.now()}`,
        platformStatement: 'Live party projection',
      },
    })
    expect(party.statusCode, party.body).toBe(201)
    const partyId = party.json().data.id
    await worker.drain()
    const partyCard = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `party:${partyId}:created` },
    })
    expect(partyCard.renderKind).toBe(RIVER_RENDER_KIND.partyCreated)

    const question = await db.question.create({
      data: {
        code: `launch-poll-${Date.now()}`,
        version: 1,
        wording: 'Launch gate poll?',
        answerType: 'YES_NO',
        status: 'ACTIVE',
      },
    })
    const pollCreated = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAdmin(),
      payload: {
        ownerType: 'PLATFORM',
        purpose: 'Launch gate poll',
        audience: 'PUBLIC',
        questions: [{ questionVersionId: question.id, order: 0 }],
      },
    })
    expect(pollCreated.statusCode, pollCreated.body).toBe(201)
    const pollId = pollCreated.json().data.id
    const published = await app.inject({
      method: 'POST',
      url: `/polls/${pollId}/publish`,
      headers: asAdmin(),
    })
    expect(published.statusCode, published.body).toBe(200)
    await worker.drain()
    const pollCard = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${pollId}` } })
    expect(pollCard.renderKind).toBe(RIVER_RENDER_KIND.poll)

    const invitee = await db.campaign.create({
      data: {
        ownerId: testOtherUserId,
        handle: `launch-invitee-${Date.now()}`,
        publicName: 'Invitee',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const thumb = await db.media.create({
      data: {
        ownerId: testUserId,
        kind: 'IMAGE',
        status: 'READY',
        url: '/media/launch-debate/content',
        contentType: 'image/png',
        width: 1,
        height: 1,
      },
    })
    const topic = await db.topic.create({
      data: { slug: `launch-debate-${Date.now()}`, name: 'Launch debate topic' },
    })
    const challenge = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(testUserId),
      payload: {
        title: 'Launch gate debate',
        durationMinutes: 30,
        thumbnailMediaId: thumb.id,
        inviteeCampaignIds: [invitee.id],
        topicId: topic.id,
        proposedAt: new Date(Date.now() + 60_000).toISOString(),
      },
    })
    expect(challenge.statusCode, challenge.body).toBe(201)
    const accepted = await app.inject({
      method: 'POST',
      url: `/debate-challenges/${challenge.json().data.id}/respond`,
      headers: asAuth(testOtherUserId),
      payload: { action: 'ACCEPT' },
    })
    expect(accepted.statusCode, accepted.body).toBe(200)
    const debateId = challenge.json().data.debateId as string
    await worker.drain()
    const upcoming = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `debate:${debateId}` } })
    expect(upcoming.renderKind).toBe(RIVER_RENDER_KIND.debate)
    expect(upcoming.renderPayloadJson).toMatchObject({ lifecycleState: 'UPCOMING' })
    const debateCreatedAt = upcoming.publishedAt.toISOString()
    const upcomingId = upcoming.id

    const started = await app.inject({
      method: 'POST',
      url: `/debates/${debateId}/start`,
      headers: asAuth(testUserId),
    })
    expect(started.statusCode, started.body).toBe(200)
    await worker.drain()
    const live = await db.riverItem.findUniqueOrThrow({ where: { id: upcomingId } })
    expect(live.renderPayloadJson).toMatchObject({ lifecycleState: 'ACTIVE' })
    expect(live.publishedAt.toISOString()).toBe(debateCreatedAt)

    const completed = await app.inject({
      method: 'POST',
      url: `/debates/${debateId}/complete`,
      headers: asAuth(testUserId),
    })
    expect(completed.statusCode, completed.body).toBe(200)
    await worker.drain()
    const past = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `debate:${debateId}` } })
    expect(past.renderPayloadJson).toMatchObject({ lifecycleState: 'PAST' })
    expect(past.publishedAt.toISOString()).toBe(debateCreatedAt)

    const page1 = await app.inject({
      method: 'GET',
      url: '/river?limit=3',
      headers: asAuth(testUserId),
    })
    expect(page1.statusCode, page1.body).toBe(200)
    const first = page1.json()
    expect(first.data).toHaveLength(3)
    expect(first.meta.hasMore).toBe(true)
    const page2 = await app.inject({
      method: 'GET',
      url: `/river?limit=3&cursor=${encodeURIComponent(first.meta.nextCursor)}`,
      headers: asAuth(testUserId),
    })
    expect(page2.statusCode, page2.body).toBe(200)
    const ids = [...first.data, ...page2.json().data].map((item: { id: string }) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    const times = [...first.data, ...page2.json().data].map((item: { publishedAt: string }) => item.publishedAt)
    for (let i = 1; i < times.length; i++) {
      expect(times[i - 1]! >= times[i]!).toBe(true)
    }

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/posts/${shortId}`,
      headers: asAuth(testUserId),
    })
    expect(deleted.statusCode, deleted.body).toBe(200)
    await worker.drain()
    const riverAfterDelete = await app.inject({
      method: 'GET',
      url: `/river?creatorCampaignId=${draft.id}&sourceEntityType=Post`,
      headers: asAuth(testUserId),
    })
    expect(riverAfterDelete.json().data.map((item: { sourceEntityId: string }) => item.sourceEntityId))
      .not.toContain(shortId)

    const pendingPost = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: { campaignId: draft.id, body: 'Pending across restart', format: 'SHORT' },
    })
    expect(pendingPost.statusCode, pendingPost.body).toBe(201)
    const pendingId = pendingPost.json().data.id
    expect(await db.domainEventDelivery.count({
      where: { consumer: 'RIVER', processedAt: null, event: { entityId: pendingId } },
    })).toBe(1)
    const healthPending = await worker.getHealth()
    expect(healthPending.pending).toBeGreaterThanOrEqual(1)
    expect(healthPending.oldestPendingAgeMs).toEqual(expect.any(Number))

    // Simulate process restart: a fresh worker drains leftover deliveries.
    const resumed = new RiverWorker()
    await resumed.drain()
    const recovered = await db.riverItem.findUnique({ where: { dedupeKey: `post:${pendingId}` } })
    expect(recovered?.renderKind).toBe(RIVER_RENDER_KIND.postShort)
    expect((await resumed.getHealth()).lastSuccessfulBatchAt).toEqual(expect.any(String))

    resumed.startPolling(60_000)
    expect((await resumed.getHealth()).polling).toBe(true)
    await resumed.stop()
    expect((await resumed.getHealth()).polling).toBe(false)
  })

  it('does not stall the batch on one malformed delivery', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: `poison-${Date.now()}`,
        publicName: 'Poison Test',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const good = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: { campaignId: campaign.id, body: 'Survives poison neighbor', format: 'SHORT' },
    })
    expect(good.statusCode, good.body).toBe(201)

    await db.domainEventOutbox.create({
      data: {
        eventType: 'PoisonPost',
        eventVersion: 1,
        entityType: 'Post',
        entityId: `poison-${Date.now()}`,
        entityVersion: 1,
        correlationId: crypto.randomUUID(),
        payloadJson: { notAPost: true },
        occurredAt: new Date(Date.now() - 5_000),
        publishedAt: new Date(),
        deliveries: { create: { consumer: 'RIVER' } },
      },
    })

    const result = await worker.runBatch({ maxAttempts: 5 })
    expect(result.failed).toBeGreaterThanOrEqual(1)
    expect(result.processed).toBeGreaterThanOrEqual(1)
    await worker.drain()
    expect(await db.riverItem.count({ where: { sourceEntityId: good.json().data.id } })).toBe(1)
  })
})
