import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAdmin, asAuth, testOtherUserId, testUserId } from '../helpers'
import { RiverWorker } from '../../workers/RiverWorker'
import { appendRiverDomainEvent } from '../../services/DomainEventService'

const app = buildTestApp()
const worker = new RiverWorker()

async function createPoll(options: {
  resultVisibility?: 'LIVE' | 'ON_CLOSE'
  startAt?: string
  endAt?: string
  audience?: 'PUBLIC' | 'AUTHENTICATED' | 'PARTY_MEMBERS' | 'INVITE_ONLY'
} = {}) {
  const question = await db.question.create({
    data: {
      code: `river-poll-${crypto.randomUUID()}`,
      version: 1,
      wording: 'Which direction should we take?',
      answerType: 'SINGLE_CHOICE',
      optionsJson: [
        { value: 'forward', label: 'Forward' },
        { value: 'back', label: 'Back' },
      ],
      status: 'ACTIVE',
    },
  })
  const created = await app.inject({
    method: 'POST',
    url: '/polls',
    headers: asAdmin(),
    payload: {
      ownerType: 'PLATFORM',
      purpose: 'River direction poll',
      audience: options.audience,
      resultVisibility: options.resultVisibility ?? 'LIVE',
      startAt: options.startAt,
      endAt: options.endAt,
      questions: [{ questionVersionId: question.id, order: 0 }],
    },
  })
  expect(created.statusCode, created.body).toBe(201)
  const poll = created.json().data
  const published = await app.inject({
    method: 'POST',
    url: `/polls/${poll.id}/publish`,
    headers: asAdmin(),
  })
  expect(published.statusCode, published.body).toBe(200)
  return published.json().data
}

async function vote(pollId: string, userId: string, requestId = crypto.randomUUID()) {
  return app.inject({
    method: 'POST',
    url: `/polls/${pollId}/vote`,
    headers: asAuth(userId),
    payload: { requestId, valueJson: { choice: 'forward' } },
  })
}

describe.sequential('interactive River polls (real database)', () => {
  it('projects one card, records an idempotent vote, and refreshes aggregate results', async () => {
    const poll = await createPoll()
    await worker.drain()
    const before = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })

    const requestId = crypto.randomUUID()
    const first = await vote(poll.id, testUserId, requestId)
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json().data.sampleSize).toBe(1)

    const retry = await vote(poll.id, testUserId, requestId)
    expect(retry.statusCode, retry.body).toBe(200)
    expect(retry.json().data.sampleSize).toBe(1)

    const duplicate = await vote(poll.id, testUserId)
    expect(duplicate.statusCode, duplicate.body).toBe(409)

    await worker.drain()
    const items = await db.riverItem.findMany({ where: { sourceEntityType: 'Poll', sourceEntityId: poll.id } })
    expect(items).toHaveLength(1)
    expect(items[0]!.id).toBe(before.id)
    expect((items[0]!.renderPayloadJson as any).sampleSize).toBe(1)
    expect((items[0]!.renderPayloadJson as any).questions[0].tally['{"choice":"forward"}']).toBe(1)

    await db.$transaction((tx) => appendRiverDomainEvent(tx, {
      eventType: 'StalePollSnapshot',
      entityType: 'Poll',
      entityId: poll.id,
      entityVersion: 1,
      river: {
        dedupeKey: `poll:${poll.id}`,
        sourceEntityType: 'Poll',
        creatorType: 'SYSTEM',
        publishedAt: new Date().toISOString(),
        visibility: 'PUBLIC',
        renderKind: 'poll',
        renderPayload: { sampleSize: 0, title: 'Stale' },
      },
    }))
    await worker.drain()
    const afterStale = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })
    expect((afterStale.renderPayloadJson as any).sampleSize).toBe(1)
  })

  it('serializes concurrent votes from distinct identities into one aggregate card', async () => {
    const poll = await createPoll()
    const voters = await Promise.all(Array.from({ length: 6 }, (_, index) => db.user.create({
      data: {
        email: `river-voter-${index}-${crypto.randomUUID()}@test.local`,
        passwordHash: 'x',
      },
    })))

    const responses = await Promise.all(voters.map((voter) => vote(poll.id, voter.id)))
    expect(responses.every((response) => response.statusCode === 200), responses.map((r) => r.body).join('\n')).toBe(true)
    expect(await db.pollResponse.count({ where: { pollId: poll.id, status: 'COMPLETED' } })).toBe(voters.length)

    await worker.drain()
    const items = await db.riverItem.findMany({ where: { sourceEntityType: 'Poll', sourceEntityId: poll.id } })
    expect(items).toHaveLength(1)
    expect((items[0]!.renderPayloadJson as any).sampleSize).toBe(voters.length)
  })

  it('tombstones on unpublish, preserves identity on republish, closes, and rebuilds reproducibly', async () => {
    const poll = await createPoll({ resultVisibility: 'ON_CLOSE' })
    await worker.drain()
    const original = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })

    const unpublished = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/unpublish`,
      headers: asAdmin(),
    })
    expect(unpublished.statusCode, unpublished.body).toBe(200)
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: original.id } })).moderationState).toBe('REMOVED')

    const republished = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/publish`,
      headers: asAdmin(),
    })
    expect(republished.statusCode, republished.body).toBe(200)
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: original.id } })).moderationState).toBe('CLEAN')

    const voted = await vote(poll.id, testOtherUserId)
    expect(voted.statusCode, voted.body).toBe(200)
    const closed = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/close`,
      headers: asAdmin(),
    })
    expect(closed.statusCode, closed.body).toBe(200)
    await worker.drain()
    const closedItem = await db.riverItem.findUniqueOrThrow({ where: { id: original.id } })
    expect((closedItem.renderPayloadJson as any).pollStatus).toBe('CLOSED')
    expect((closedItem.renderPayloadJson as any).resultsVisible).toBe(true)

    const report = await app.inject({
      method: 'POST',
      url: '/reports',
      headers: asAuth(testUserId),
      payload: { subjectType: 'POLL', subjectId: poll.id, reasonCategory: 'MISINFORMATION' },
    })
    expect(report.statusCode, report.body).toBe(201)
    const moderated = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${report.json().data.caseId}/actions`,
      headers: asAdmin(),
      payload: { actionType: 'REMOVE_CONTENT', targetType: 'POLL', targetId: poll.id },
    })
    expect(moderated.statusCode, moderated.body).toBe(201)
    await worker.drain()
    expect((await db.riverItem.findUniqueOrThrow({ where: { id: original.id } })).moderationState).toBe('REMOVED')

    await worker.rebuild({ entityType: 'Poll', entityIds: [poll.id] })
    const rebuilt = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })
    expect((rebuilt.renderPayloadJson as any).sampleSize).toBe(1)
    expect((rebuilt.renderPayloadJson as any).pollStatus).toBe('CANCELED')
    expect(rebuilt.moderationState).toBe('REMOVED')
  })

  it('suppresses non-shared audience polls during projection', async () => {
    const poll = await createPoll({ audience: 'INVITE_ONLY' })
    await worker.drain()
    const item = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })
    expect(item.moderationState).toBe('REMOVED')

    const river = await app.inject({
      method: 'GET',
      url: '/river?sourceEntityType=Poll',
      headers: asAuth(testUserId),
    })
    expect(river.statusCode, river.body).toBe(200)
    expect(river.json().data).toHaveLength(0)
  })

  it('closes an expired poll atomically on the first late vote attempt', async () => {
    const poll = await createPoll({ resultVisibility: 'ON_CLOSE' })
    await db.poll.update({
      where: { id: poll.id },
      data: { endAt: new Date(Date.now() - 1_000) },
    })
    const late = await vote(poll.id, testUserId)
    expect(late.statusCode, late.body).toBe(409)
    expect((await db.poll.findUniqueOrThrow({ where: { id: poll.id } })).status).toBe('CLOSED')

    await worker.drain()
    const item = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })
    expect((item.renderPayloadJson as any).pollStatus).toBe('CLOSED')
    expect((item.renderPayloadJson as any).resultsVisible).toBe(true)
  })

  it('opens a scheduled poll lazily before accepting its first eligible vote', async () => {
    const poll = await createPoll({ startAt: new Date(Date.now() + 60_000).toISOString() })
    expect(poll.status).toBe('SCHEDULED')
    await db.poll.update({ where: { id: poll.id }, data: { startAt: new Date(Date.now() - 1_000) } })

    const accepted = await vote(poll.id, testUserId)
    expect(accepted.statusCode, accepted.body).toBe(200)
    expect((await db.poll.findUniqueOrThrow({ where: { id: poll.id } })).status).toBe('ACTIVE')

    await worker.drain()
    const item = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `poll:${poll.id}` } })
    expect((item.renderPayloadJson as any).pollStatus).toBe('ACTIVE')
    expect((item.renderPayloadJson as any).sampleSize).toBe(1)
  })
})
