import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAdmin, asAuth, testOtherUserId, testUserId } from '../helpers'
import { RiverWorker } from '../../workers/RiverWorker'
import { appendRiverDomainEvent, buildLifecycleRiverSnapshot } from '../../services/DomainEventService'
import { enqueueDebateRebuildSnapshots } from '../../services/DebateService'

const app = buildTestApp()
const worker = new RiverWorker()

async function readyThumb(ownerId: string) {
  return db.media.create({
    data: {
      ownerId,
      kind: 'IMAGE',
      status: 'READY',
      contentType: 'image/png',
      url: '/media/test-debate-thumb/content',
      width: 1,
      height: 1,
    },
  })
}

async function scheduleDebate(
  suffix: string,
  proposedAt = new Date(Date.now() + 60_000),
  userIds = { initiator: testUserId, invitee: testOtherUserId },
) {
  const initiator = await db.campaign.create({
    data: { ownerId: userIds.initiator, handle: `river-debate-a-${suffix}`, publicName: `Alice ${suffix}` },
  })
  const invitee = await db.campaign.create({
    data: { ownerId: userIds.invitee, handle: `river-debate-b-${suffix}`, publicName: `Bob ${suffix}` },
  })
  const topic = await db.topic.create({
    data: { slug: `river-debate-topic-${suffix}`, name: `Topic ${suffix}` },
  })
  const thumb = await readyThumb(userIds.initiator)
  const challenge = await app.inject({
    method: 'POST',
    url: '/debate-challenges',
    headers: asAuth(userIds.initiator),
    payload: {
      title: `River debate ${suffix}`,
      durationMinutes: 45,
      thumbnailMediaId: thumb.id,
      inviteeCampaignIds: [invitee.id],
      topicId: topic.id,
      proposedAt: proposedAt.toISOString(),
    },
  })
  expect(challenge.statusCode, challenge.body).toBe(201)
  const accepted = await app.inject({
    method: 'POST',
    url: `/debate-challenges/${challenge.json().data.id}/respond`,
    headers: asAuth(userIds.invitee),
    payload: { action: 'ACCEPT' },
  })
  expect(accepted.statusCode, accepted.body).toBe(200)
  const debate = await db.debate.findUniqueOrThrow({
    where: { id: challenge.json().data.debateId },
  })
  return { debate, initiator, invitee, topic }
}

describe.sequential('debate River lifecycle (real database)', () => {
  it('refreshes one standardized item from future to active, paused, and past', async () => {
    const { debate, topic, initiator } = await scheduleDebate('lifecycle')
    await worker.drain()
    const upcoming = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `debate:${debate.id}` } })
    expect(upcoming.renderKind).toBe('debate')
    expect(upcoming.sourceEntityVersion).toBe(1)
    expect(upcoming.renderPayloadJson).toMatchObject({
      schemaVersion: 1,
      lifecycleState: 'UPCOMING',
      debateStatus: 'SCHEDULED',
      topicId: topic.id,
      participantCount: 2,
    })

    const started = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/start`,
      headers: asAuth(testUserId),
    })
    expect(started.statusCode, started.body).toBe(200)
    await worker.drain()
    const active = await db.riverItem.findUniqueOrThrow({ where: { id: upcoming.id } })
    expect(active.sourceEntityVersion).toBe(2)
    expect(active.publishedAt.getTime()).toBe(upcoming.publishedAt.getTime())
    expect(active.renderPayloadJson).toMatchObject({
      lifecycleState: 'ACTIVE',
      debateStatus: 'LIVE',
    })

    const removed = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/participants/${initiator.id}/remove`,
      headers: asAdmin(),
    })
    expect(removed.statusCode, removed.body).toBe(200)
    await worker.drain()
    const withParticipantRemoved = await db.riverItem.findUniqueOrThrow({ where: { id: upcoming.id } })
    expect(withParticipantRemoved.sourceEntityVersion).toBe(3)
    expect(withParticipantRemoved.renderPayloadJson).toMatchObject({ participantCount: 1 })

    const paused = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/pause`,
      headers: asAdmin(),
    })
    expect(paused.statusCode, paused.body).toBe(200)
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: upcoming.id } })).renderPayloadJson)
      .toMatchObject({ lifecycleState: 'PAUSED', debateStatus: 'INTERRUPTED' })

    const completed = await app.inject({
      method: 'POST',
      url: `/debates/${debate.id}/complete`,
      headers: asAuth(testOtherUserId),
    })
    expect(completed.statusCode, completed.body).toBe(200)
    expect(completed.json().data.endedAt).not.toBeNull()
    await worker.drain()

    const past = await db.riverItem.findUniqueOrThrow({ where: { id: upcoming.id } })
    expect(past.sourceEntityVersion).toBe(5)
    expect(past.publishedAt.getTime()).toBe(upcoming.publishedAt.getTime())
    expect(past.renderPayloadJson).toMatchObject({
      lifecycleState: 'PAST',
      debateStatus: 'COMPLETED',
    })
    expect((past.renderPayloadJson as any).endedAt).toEqual(expect.any(String))
    expect(await db.riverItem.count({ where: { sourceEntityType: 'Debate', sourceEntityId: debate.id } })).toBe(1)

    await db.$transaction((tx) => appendRiverDomainEvent(tx, {
      eventType: 'StaleDebateSnapshot',
      entityType: 'Debate',
      entityId: debate.id,
      entityVersion: 2,
      river: buildLifecycleRiverSnapshot({
        sourceEntityType: 'Debate',
        sourceEntityId: debate.id,
        lifecycleState: 'ACTIVE',
        title: 'Stale live debate',
      }),
    }))
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: upcoming.id } })).renderPayloadJson)
      .toMatchObject({ lifecycleState: 'PAST', debateStatus: 'COMPLETED' })

    await enqueueDebateRebuildSnapshots([debate.id])
    await worker.rebuild({ entityType: 'Debate', entityIds: [debate.id] })
    const rebuilt = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `debate:${debate.id}` } })
    expect(rebuilt.renderPayloadJson).toMatchObject({
      lifecycleState: 'PAST',
      debateStatus: 'COMPLETED',
      participantCount: 1,
    })
  })

  it('projects cancellation and suppresses a debate hidden by moderation', async () => {
    const canceledSetup = await scheduleDebate('canceled')
    await worker.drain()
    const canceledItem = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `debate:${canceledSetup.debate.id}` },
    })
    const terminateCase = await db.moderationCase.create({
      data: { subjectType: 'DEBATE', subjectId: canceledSetup.debate.id },
    })
    const terminated = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${terminateCase.id}/actions`,
      headers: asAdmin(),
      payload: {
        actionType: 'TERMINATE_EVENT',
        targetType: 'DEBATE',
        targetId: canceledSetup.debate.id,
      },
    })
    expect(terminated.statusCode, terminated.body).toBe(201)
    await worker.drain()
    const canceled = await db.riverItem.findUniqueOrThrow({ where: { id: canceledItem.id } })
    expect(canceled.moderationState).toBe('CLEAN')
    expect(canceled.renderPayloadJson).toMatchObject({
      lifecycleState: 'CANCELED',
      debateStatus: 'CANCELED',
    })

    const hiddenUsers = await Promise.all([
      db.user.create({ data: { email: 'hidden-debate-a@test.local', passwordHash: 'x' } }),
      db.user.create({ data: { email: 'hidden-debate-b@test.local', passwordHash: 'x' } }),
    ])
    const hiddenSetup = await scheduleDebate('hidden', new Date(Date.now() + 60_000), {
      initiator: hiddenUsers[0]!.id,
      invitee: hiddenUsers[1]!.id,
    })
    await worker.drain()
    const hiddenItem = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `debate:${hiddenSetup.debate.id}` },
    })
    const hideCase = await db.moderationCase.create({
      data: { subjectType: 'DEBATE', subjectId: hiddenSetup.debate.id },
    })
    const hidden = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${hideCase.id}/actions`,
      headers: asAdmin(),
      payload: {
        actionType: 'HIDE_CONTENT',
        targetType: 'DEBATE',
        targetId: hiddenSetup.debate.id,
      },
    })
    expect(hidden.statusCode, hidden.body).toBe(201)
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: hiddenItem.id } })).moderationState).toBe('REMOVED')

    const river = await app.inject({
      method: 'GET',
      url: '/river?sourceEntityType=Debate',
      headers: asAuth(testUserId),
    })
    expect(river.statusCode, river.body).toBe(200)
    expect(river.json().data.map((item: any) => item.sourceEntityId)).toContain(canceledSetup.debate.id)
    expect(river.json().data.map((item: any) => item.sourceEntityId)).not.toContain(hiddenSetup.debate.id)
  })

  // Invariant requested during review of the debate-visibility fix: a
  // pending invite must never leak through River either, independent of
  // Debate.status — an instant challenge is created LIVE before the
  // invitee has responded, and a scheduled one sits at SCHEDULED the whole
  // time it's pending. Both must project suppressed (moderationState
  // REMOVED) and never appear in GET /river, exactly like assertDebateReadable
  // hides them from GET /debates and GET /debates/{id}.
  it('never projects a visible River item for a debate with any still-INVITED participant, regardless of Debate.status', async () => {
    const pendingUsers = await Promise.all([
      db.user.create({ data: { email: `river-pending-live-a-${crypto.randomUUID()}@test.local`, passwordHash: 'x' } }),
      db.user.create({ data: { email: `river-pending-live-b-${crypto.randomUUID()}@test.local`, passwordHash: 'x' } }),
      db.user.create({ data: { email: `river-pending-sched-a-${crypto.randomUUID()}@test.local`, passwordHash: 'x' } }),
      db.user.create({ data: { email: `river-pending-sched-b-${crypto.randomUUID()}@test.local`, passwordHash: 'x' } }),
      db.user.create({ data: { email: `river-pending-bystander-${crypto.randomUUID()}@test.local`, passwordHash: 'x' } }),
    ])
    const [liveA, liveB, schedA, schedB, bystander] = pendingUsers.map((u) => u.id)

    // Instant (LIVE) — invitee never responds.
    await db.campaign.create({ data: { ownerId: liveA!, handle: `river-pending-live-a-${crypto.randomUUID().slice(0, 6)}`, publicName: 'Live Initiator' } })
    const liveInvitee = await db.campaign.create({ data: { ownerId: liveB!, handle: `river-pending-live-b-${crypto.randomUUID().slice(0, 6)}`, publicName: 'Live Invitee' } })
    const liveChallenge = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(liveA!),
      payload: { title: 'Pending live debate', durationMinutes: 30, inviteeCampaignIds: [liveInvitee.id] },
    })
    expect(liveChallenge.statusCode, liveChallenge.body).toBe(201)
    const liveDebateId = liveChallenge.json().data.debateId as string
    expect((await db.debate.findUniqueOrThrow({ where: { id: liveDebateId } })).status).toBe('LIVE')

    // Scheduled (future) — invitee never responds.
    await db.campaign.create({ data: { ownerId: schedA!, handle: `river-pending-sched-a-${crypto.randomUUID().slice(0, 6)}`, publicName: 'Sched Initiator' } })
    const schedInvitee = await db.campaign.create({ data: { ownerId: schedB!, handle: `river-pending-sched-b-${crypto.randomUUID().slice(0, 6)}`, publicName: 'Sched Invitee' } })
    const schedChallenge = await app.inject({
      method: 'POST',
      url: '/debate-challenges',
      headers: asAuth(schedA!),
      payload: {
        title: 'Pending scheduled debate',
        durationMinutes: 30,
        inviteeCampaignIds: [schedInvitee.id],
        proposedAt: new Date(Date.now() + 60_000).toISOString(),
      },
    })
    expect(schedChallenge.statusCode, schedChallenge.body).toBe(201)
    const schedDebateId = schedChallenge.json().data.debateId as string
    expect((await db.debate.findUniqueOrThrow({ where: { id: schedDebateId } })).status).toBe('SCHEDULED')

    await worker.drain()

    const liveItem = await db.riverItem.findUnique({ where: { dedupeKey: `debate:${liveDebateId}` } })
    expect(liveItem).not.toBeNull()
    expect(liveItem!.moderationState).toBe('REMOVED')

    const schedItem = await db.riverItem.findUnique({ where: { dedupeKey: `debate:${schedDebateId}` } })
    expect(schedItem).not.toBeNull()
    expect(schedItem!.moderationState).toBe('REMOVED')

    const river = await app.inject({
      method: 'GET',
      url: '/river?sourceEntityType=Debate',
      headers: asAuth(bystander!),
    })
    expect(river.statusCode, river.body).toBe(200)
    const projectedIds = river.json().data.map((item: any) => item.sourceEntityId)
    expect(projectedIds).not.toContain(liveDebateId)
    expect(projectedIds).not.toContain(schedDebateId)
  })
})
