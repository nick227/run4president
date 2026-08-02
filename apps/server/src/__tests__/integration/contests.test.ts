import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { asAdmin, asAuth, buildTestApp, expectPublicReadMatrix, testAdminUserId, testOtherUserId, testUserId } from '../helpers'
import { ContestService } from '../../services/ContestService'
import { ContestScheduler } from '../../workers/ContestScheduler'
import { RiverWorker } from '../../workers/RiverWorker'
import { enqueueContestRebuildSnapshots } from '../../services/ContestRiverProjection'

const app = buildTestApp()

function iso(offsetMs: number) {
  return new Date(Date.now() + offsetMs).toISOString()
}

async function campaign(ownerId: string, handle: string) {
  return db.campaign.create({
    data: { ownerId, handle, publicName: handle, status: 'ACTIVE', launchedAt: new Date() },
  })
}

async function contestCategory(slug = 'elections-politics', name = 'Politics & Government') {
  const group = await db.topic.create({ data: { slug: 'contest-categories', name: 'Election categories' } })
  return db.topic.create({ data: { slug, name, parentId: group.id } })
}

describe('categorized user-created contests', () => {
  it('rebuilds stale contest attribution from an authoritative versioned snapshot', async () => {
    const creatorCampaign = await campaign(testUserId, 'river-contest-creator')
    const category = await contestCategory('river-rebuild', 'River Rebuild')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Rebuild this choice',
      slug: 'rebuild-this-choice',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now + 3_600_000),
      nominationEndAt: new Date(now + 7_200_000),
      votingStartAt: new Date(now + 10_800_000),
      votingEndAt: new Date(now + 14_400_000),
      reviewEndsAt: new Date(now + 18_000_000),
      status: 'NOMINATIONS_SCHEDULED',
      publishedAt: new Date(),
    } })
    await db.riverItem.create({ data: {
      sourceEntityType: 'Contest',
      sourceEntityId: contest.id,
      sourceEntityVersion: contest.version,
      creatorType: 'SYSTEM',
      publishedAt: contest.publishedAt!,
      visibility: 'PUBLIC',
      renderKind: 'contest',
      renderPayloadJson: { title: contest.title },
      dedupeKey: `contest:${contest.id}`,
      producingEventId: 'stale-contest-projection',
    } })

    await enqueueContestRebuildSnapshots([contest.id])
    expect(await new RiverWorker().rebuild({ entityType: 'Contest', entityIds: [contest.id] })).toMatchObject({ failed: 0 })

    const rebuilt = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `contest:${contest.id}` } })
    expect(rebuilt).toMatchObject({
      sourceEntityVersion: contest.version + 1,
      creatorType: 'CAMPAIGN',
      creatorCampaignId: creatorCampaign.id,
    })
  })

  it('advances a qualified ballot to VOTING_SCHEDULED once and emits the post-increment version', async () => {
    const category = await contestCategory('scheduler-ready', 'Scheduler Ready')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Ready for voting',
      slug: 'ready-for-voting',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now - 7_200_000),
      nominationEndAt: new Date(now - 3_600_000),
      votingStartAt: new Date(now + 3_600_000),
      votingEndAt: new Date(now + 7_200_000),
      reviewEndsAt: new Date(now + 10_800_000),
      status: 'QUALIFICATION',
      publishedAt: new Date(now - 7_200_000),
    } })
    await db.contestOption.createMany({ data: ['One', 'Two'].map((label) => ({
      contestId: contest.id,
      source: 'CREATOR' as const,
      optionType: 'LOCAL_ENTRY' as const,
      admissionStatus: 'ELIGIBLE' as const,
      consentStatus: 'NOT_REQUIRED' as const,
      label,
      sourceSnapshotJson: { label },
    })) })

    const scheduler = new ContestScheduler()
    expect(await scheduler.runBatch()).toMatchObject({ selected: 1, advanced: 1 })
    expect(await scheduler.runBatch()).toMatchObject({ selected: 1, advanced: 0 })

    const updated = await db.contest.findUniqueOrThrow({ where: { id: contest.id } })
    expect(updated).toMatchObject({ status: 'VOTING_SCHEDULED', version: contest.version + 1 })
    const events = await db.domainEventOutbox.findMany({
      where: { entityType: 'Contest', entityId: contest.id, eventType: 'contest.lifecycle.transitioned' },
      include: { deliveries: true },
    })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ entityVersion: updated.version })
    expect(events[0]?.deliveries.map((delivery) => delivery.consumer)).toEqual(['RIVER'])
    expect((events[0]?.payloadJson as any).river.renderPayload).toMatchObject({ contestStatus: 'VOTING_SCHEDULED' })

    expect(await new RiverWorker().runBatch()).toMatchObject({ processed: 1, failed: 0 })
    const riverItem = await db.riverItem.findUniqueOrThrow({ where: { dedupeKey: `contest:${contest.id}` } })
    expect(riverItem).toMatchObject({ sourceEntityVersion: updated.version, renderKind: 'contest' })
  })

  it('uses CAS so concurrent lifecycle checks produce one transition, version increment, and event', async () => {
    const category = await contestCategory('scheduler-cas', 'Scheduler CAS')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Concurrent transition',
      slug: 'concurrent-transition',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now - 3_600_000),
      nominationEndAt: new Date(now + 3_600_000),
      votingStartAt: new Date(now + 7_200_000),
      votingEndAt: new Date(now + 10_800_000),
      reviewEndsAt: new Date(now + 14_400_000),
      status: 'NOMINATIONS_SCHEDULED',
      publishedAt: new Date(now - 3_600_000),
    } })

    const service = new ContestService()
    const results = await Promise.all(Array.from({ length: 8 }, () => service.syncLifecycle(contest.id)))
    expect(results.filter((result) => result.transitioned)).toHaveLength(1)
    expect(results.every((result) => result.contest.status === 'NOMINATIONS_OPEN')).toBe(true)

    const updated = await db.contest.findUniqueOrThrow({ where: { id: contest.id } })
    expect(updated.version).toBe(contest.version + 1)
    expect(await db.domainEventOutbox.count({
      where: { entityType: 'Contest', entityId: contest.id, eventType: 'contest.lifecycle.transitioned' },
    })).toBe(1)
  })

  it('retries and recomputes eligibility when an option withdrawal wins the aggregate-version race', async () => {
    const category = await contestCategory('scheduler-eligibility-race', 'Scheduler Eligibility Race')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Eligibility race',
      slug: 'eligibility-race',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now - 7_200_000),
      nominationEndAt: new Date(now - 3_600_000),
      votingStartAt: new Date(now + 3_600_000),
      votingEndAt: new Date(now + 7_200_000),
      reviewEndsAt: new Date(now + 10_800_000),
      status: 'QUALIFICATION',
      publishedAt: new Date(now - 7_200_000),
    } })
    const options = await Promise.all(['One', 'Two'].map((label) => db.contestOption.create({ data: {
      contestId: contest.id,
      source: 'CREATOR',
      optionType: 'LOCAL_ENTRY',
      admissionStatus: 'ELIGIBLE',
      consentStatus: 'NOT_REQUIRED',
      label,
      sourceSnapshotJson: { label },
    } })))

    let mutationReady!: () => void
    let releaseMutation!: () => void
    const ready = new Promise<void>((resolve) => { mutationReady = resolve })
    const release = new Promise<void>((resolve) => { releaseMutation = resolve })
    const mutation = db.$transaction(async (tx) => {
      await tx.contestOption.update({
        where: { id: options[1]!.id },
        data: { admissionStatus: 'WITHDRAWN', withdrawnAt: new Date() },
      })
      await tx.contest.update({ where: { id: contest.id }, data: { version: { increment: 1 } } })
      mutationReady()
      await release
    }, { timeout: 10_000 })

    await ready
    const lifecycle = new ContestService().syncLifecycle(contest.id)
    // The lifecycle CAS reaches the Contest row while the eligibility
    // mutation holds it. Once released, its stale version loses and the next
    // attempt must count eligible options again.
    await new Promise((resolve) => setTimeout(resolve, 150))
    releaseMutation()
    const [result] = await Promise.all([lifecycle, mutation])

    expect(result).toMatchObject({
      claimed: true,
      transitioned: false,
      fromStatus: 'QUALIFICATION',
      toStatus: 'QUALIFICATION',
      casRetries: 1,
    })
    const updated = await db.contest.findUniqueOrThrow({ where: { id: contest.id } })
    expect(updated).toMatchObject({ status: 'QUALIFICATION', version: contest.version + 1 })
    expect(await db.domainEventOutbox.count({
      where: { entityType: 'Contest', entityId: contest.id, eventType: 'contest.lifecycle.transitioned' },
    })).toBe(0)
  })

  it('skips a row claimed by another replica without waiting', async () => {
    const category = await contestCategory('scheduler-lock', 'Scheduler Lock')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Claimed elsewhere',
      slug: 'claimed-elsewhere',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now - 3_600_000),
      nominationEndAt: new Date(now + 3_600_000),
      votingStartAt: new Date(now + 7_200_000),
      votingEndAt: new Date(now + 10_800_000),
      reviewEndsAt: new Date(now + 14_400_000),
      status: 'NOMINATIONS_SCHEDULED',
      publishedAt: new Date(now - 3_600_000),
    } })

    let lockReady!: () => void
    let releaseLock!: () => void
    const ready = new Promise<void>((resolve) => { lockReady = resolve })
    const release = new Promise<void>((resolve) => { releaseLock = resolve })
    const holder = db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `contest-lifecycle:${contest.id}`,
      )
      lockReady()
      await release
    }, { timeout: 10_000 })

    await ready
    try {
      expect(await new ContestScheduler().runBatch()).toMatchObject({
        selected: 1,
        claimed: 0,
        skippedLocked: 1,
        advanced: 0,
        failed: 0,
      })
    } finally {
      releaseLock()
      await holder
    }
  }, 15_000)

  it('isolates a failed scheduler row and reports retry telemetry from the remaining work', async () => {
    const category = await contestCategory('scheduler-isolation', 'Scheduler Isolation')
    const now = Date.now()
    const rows = await Promise.all(['Fails', 'Continues'].map((title, index) => db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title,
      slug: `scheduler-isolation-${index}`,
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now + 3_600_000),
      nominationEndAt: new Date(now + 7_200_000),
      votingStartAt: new Date(now + 10_800_000),
      votingEndAt: new Date(now + 14_400_000),
      reviewEndsAt: new Date(now + 18_000_000),
      status: 'NOMINATIONS_SCHEDULED',
      publishedAt: new Date(),
    } })))
    const byId = new Map(rows.map((row) => [row.id, row]))
    let calls = 0
    const service = {
      syncLifecycle: async (contestId: string) => {
        calls += 1
        if (calls === 1) throw new Error('synthetic row failure')
        const contest = byId.get(contestId)!
        return {
          claimed: true as const,
          contest: { ...contest, office: null, categoryTopic: category },
          transitioned: false,
          fromStatus: contest.status,
          toStatus: contest.status,
          casRetries: 2,
        }
      },
    }

    const originalError = console.error
    console.error = () => undefined
    try {
      expect(await new ContestScheduler(service as any).runBatch()).toMatchObject({
        selected: 2,
        claimed: 1,
        skippedLocked: 0,
        advanced: 0,
        unchanged: 1,
        failed: 1,
        casRetries: 2,
      })
    } finally {
      console.error = originalError
    }
  })

  it('finalizes once under contention with a deterministic snapshot key and matching event version', async () => {
    const category = await contestCategory('scheduler-finalize', 'Scheduler Finalize')
    const now = Date.now()
    const contest = await db.contest.create({ data: {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE',
      title: 'Concurrent finalization',
      slug: 'concurrent-finalization',
      electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: new Date(now - 18_000_000),
      nominationEndAt: new Date(now - 14_400_000),
      votingStartAt: new Date(now - 10_800_000),
      votingEndAt: new Date(now - 7_200_000),
      reviewEndsAt: new Date(now - 3_600_000),
      // Simulates scheduler downtime across every intermediate deadline.
      // One recovery call must jump straight to finalized output.
      status: 'NOMINATIONS_SCHEDULED',
      publishedAt: new Date(now - 18_000_000),
    } })
    await db.contestOption.createMany({ data: ['Alpha', 'Beta'].map((label) => ({
      contestId: contest.id,
      source: 'CREATOR' as const,
      optionType: 'LOCAL_ENTRY' as const,
      admissionStatus: 'ELIGIBLE' as const,
      consentStatus: 'NOT_REQUIRED' as const,
      label,
      sourceSnapshotJson: { label },
    })) })

    const service = new ContestService()
    const results = await Promise.all(Array.from({ length: 6 }, () => service.syncLifecycle(contest.id)))
    expect(results.filter((result) => result.transitioned)).toHaveLength(1)
    expect(results.every((result) => result.contest.status === 'FINALIZED')).toBe(true)

    const updated = await db.contest.findUniqueOrThrow({ where: { id: contest.id } })
    const snapshots = await db.contestResultSnapshot.findMany({ where: { contestId: contest.id } })
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]?.idempotencyKey).toBe(`contest-result:${contest.id}:initial`)
    expect(updated.version).toBe(contest.version + 1)
    const event = await db.domainEventOutbox.findFirstOrThrow({
      where: { entityType: 'Contest', entityId: contest.id, eventType: 'contest.result.finalized' },
      include: { deliveries: true },
    })
    expect(event.entityVersion).toBe(updated.version)
    expect(event.deliveries.map((delivery) => delivery.consumer)).toEqual(['RIVER'])
    expect((event.payloadJson as any).river.renderPayload.result).toMatchObject({
      snapshotId: snapshots[0]!.id,
      ballotsCast: 0,
      quorumMet: false,
      tied: false,
      winner: null,
    })
  })

  it('applies the public-read visibility contract at query time', async () => {
    const category = await contestCategory('visibility', 'Visibility')
    const party = await db.party.create({ data: { name: 'Visible Electorate Party', handle: 'visible-electorate-party' } })
    const now = Date.now()
    const base = {
      creatorUserId: testUserId,
      categoryTopicId: category.id,
      kind: 'PREFERENCE' as const,
      electorateType: 'ALL_LOGGED_IN_USERS' as const,
      nominationStartAt: new Date(now + 86_400_000),
      nominationEndAt: new Date(now + 2 * 86_400_000),
      votingStartAt: new Date(now + 3 * 86_400_000),
      votingEndAt: new Date(now + 4 * 86_400_000),
      reviewEndsAt: new Date(now + 5 * 86_400_000),
      status: 'NOMINATIONS_SCHEDULED' as const,
      publishedAt: new Date(),
    }
    const publicVote = await db.contest.create({ data: { ...base, title: 'Public choice', slug: 'public-choice', visibility: 'PUBLIC' } })
    const unlistedVote = await db.contest.create({ data: { ...base, title: 'Unlisted choice', slug: 'unlisted-choice', visibility: 'UNLISTED' } })
    const privateVote = await db.contest.create({ data: { ...base, title: 'Private choice', slug: 'private-choice', visibility: 'PRIVATE' } })
    const draftVote = await db.contest.create({ data: { ...base, title: 'Draft choice', slug: 'draft-choice', status: 'DRAFT', publishedAt: null } })
    const partyVote = await db.contest.create({ data: {
      ...base,
      title: 'Party electorate choice',
      slug: 'party-electorate-choice',
      electorateType: 'PARTY_MEMBERS',
      electoratePartyId: party.id,
      visibility: 'PUBLIC',
    } })

    await expectPublicReadMatrix({
      app,
      collectionUrl: '/contests',
      detailUrl: (id) => `/contests/${id}`,
      authenticatedHeaders: asAuth(testUserId),
      records: [
        { id: publicVote.id, inAnonymousCollection: true, anonymousDetailStatus: 200 },
        { id: partyVote.id, inAnonymousCollection: true, anonymousDetailStatus: 200 },
        { id: unlistedVote.id, inAnonymousCollection: false, anonymousDetailStatus: 200 },
        { id: privateVote.id, inAnonymousCollection: false, anonymousDetailStatus: 404, authenticatedDetailStatus: 200 },
        { id: draftVote.id, inAnonymousCollection: false, anonymousDetailStatus: 404, authenticatedDetailStatus: 200 },
      ],
    })
  })

  it('enforces consent, admission, one eligible ballot, finalization, independent certification, and term creation', async () => {
    const alice = await campaign(testUserId, 'contest-alice')
    const bob = await campaign(testOtherUserId, 'contest-bob')
    const category = await contestCategory()
    const certifierId = '00000000-0000-0000-0000-000000000004'
    await db.user.create({ data: { id: certifierId, email: 'certifier@test.local', passwordHash: 'x', role: 'ADMIN' } })

    const create = await app.inject({
      method: 'POST',
      url: '/contests',
      headers: asAdmin(),
      payload: {
        title: 'Community Chair 2026',
        kind: 'OFFICE_ELECTION',
        categoryTopicId: category.id,
        slug: 'community-chair-2026',
        officeTitle: 'Community Chair',
        officeSlug: 'community-chair',
        scopeType: 'COMMUNITY',
        electorateType: 'ALL_LOGGED_IN_USERS',
        nominationStartAt: iso(-172_800_000),
        nominationEndAt: iso(-86_400_000),
        votingStartAt: iso(-3_600_000),
        votingEndAt: iso(3_600_000),
        reviewEndsAt: iso(7_200_000),
        termStartsAt: iso(10_800_000),
        termEndsAt: iso(10_800_000 + 30 * 86_400_000),
        quorum: 2,
      },
    })
    expect(create.statusCode, create.body).toBe(201)
    const contestId = create.json().data.id
    const privateDraft = await app.inject({ method: 'GET', url: `/contests/${contestId}` })
    expect(privateDraft.statusCode).toBe(404)

    const aliceProposal = await app.inject({
      method: 'POST', url: `/contests/${contestId}/options`, headers: asAdmin(), payload: { campaignId: alice.id },
    })
    const bobProposal = await app.inject({
      method: 'POST', url: `/contests/${contestId}/options`, headers: asAdmin(), payload: { campaignId: bob.id },
    })
    expect(aliceProposal.statusCode, aliceProposal.body).toBe(201)
    expect(bobProposal.statusCode, bobProposal.body).toBe(201)
    const aliceOption = aliceProposal.json().data
    const bobOption = bobProposal.json().data
    expect(aliceOption.consentStatus).toBe('PENDING')

    const prematureAdmission = await app.inject({
      method: 'POST', url: `/contests/${contestId}/options/${aliceOption.id}/admit`, headers: asAdmin(), payload: {},
    })
    expect(prematureAdmission.statusCode).toBe(409)

    for (const [option, ownerId] of [[aliceOption, testUserId], [bobOption, testOtherUserId]] as const) {
      const consent = await app.inject({
        method: 'POST', url: `/contests/${contestId}/options/${option.id}/consent`, headers: asAuth(ownerId), payload: {},
      })
      expect(consent.statusCode, consent.body).toBe(200)
      const admit = await app.inject({
        method: 'POST', url: `/contests/${contestId}/options/${option.id}/admit`, headers: asAdmin(), payload: {},
      })
      expect(admit.statusCode, admit.body).toBe(200)
      expect(admit.json().data.admissionStatus).toBe('ELIGIBLE')
    }

    const publish = await app.inject({ method: 'POST', url: `/contests/${contestId}/publish`, headers: asAdmin() })
    expect(publish.statusCode, publish.body).toBe(200)
    expect(publish.json().data.status).toBe('OPEN')
    const publishedEvent = await db.domainEventOutbox.findFirstOrThrow({
      where: { entityType: 'Contest', entityId: contestId, eventType: 'contest.published' },
      include: { deliveries: true },
    })
    expect(publishedEvent.deliveries.map((delivery) => delivery.consumer)).toEqual(['RIVER'])

    const hidden = await app.inject({ method: 'GET', url: `/contests/${contestId}/results` })
    expect(hidden.statusCode).toBe(200)
    expect(hidden.json().data.visible).toBe(false)

    const votes = [
      [testUserId, aliceOption.id],
      [testOtherUserId, aliceOption.id],
      [testAdminUserId, bobOption.id],
    ] as const
    for (const [voterId, optionId] of votes) {
      const ballot = await app.inject({
        method: 'POST', url: `/contests/${contestId}/ballots`, headers: asAuth(voterId),
        payload: { contestOptionId: optionId, requestId: `contest-ballot-${voterId}` },
      })
      expect(ballot.statusCode, ballot.body).toBe(201)
    }
    const duplicate = await app.inject({
      method: 'POST', url: `/contests/${contestId}/ballots`, headers: asAuth(testUserId),
      payload: { contestOptionId: bobOption.id, requestId: 'different-request' },
    })
    expect(duplicate.statusCode).toBe(409)

    await db.contest.update({
      where: { id: contestId },
      data: { votingEndAt: new Date(Date.now() - 2_000), reviewEndsAt: new Date(Date.now() - 1_000) },
    })
    const finalized = await app.inject({ method: 'GET', url: `/contests/${contestId}/results` })
    expect(finalized.statusCode, finalized.body).toBe(200)
    expect(finalized.json().data).toMatchObject({ visible: true, status: 'FINALIZED', quorumMet: true })
    expect(finalized.json().data.rows[0]).toMatchObject({ campaignId: alice.id, voteCount: 2, outcome: 'WINNER' })

    const creatorCannotCertify = await app.inject({ method: 'POST', url: `/contests/${contestId}/certify`, headers: asAdmin() })
    expect(creatorCannotCertify.statusCode).toBe(403)

    const certified = await app.inject({
      method: 'POST', url: `/contests/${contestId}/certify`, headers: asAuth(certifierId),
    })
    expect(certified.statusCode, certified.body).toBe(201)
    expect(certified.json().data).toMatchObject({ sourceContestId: contestId, campaignId: alice.id })
    const certifiedEvent = await db.domainEventOutbox.findFirstOrThrow({
      where: { entityType: 'Contest', entityId: contestId, eventType: 'contest.certified' },
      include: { deliveries: true },
    })
    expect(certifiedEvent.deliveries.map((delivery) => delivery.consumer)).toEqual(['RIVER'])
    expect((certifiedEvent.payloadJson as any).river.renderPayload).toMatchObject({
      contestStatus: 'CERTIFIED',
      result: { winner: { campaignId: alice.id, label: 'contest-alice', voteCount: 2 } },
      certification: { termId: certified.json().data.id },
    })
    expect(await db.officeTerm.count({ where: { sourceContestId: contestId } })).toBe(1)
    expect(await db.auditEvent.count({ where: { subjectType: 'Contest', subjectId: contestId } })).toBeGreaterThan(0)
    expect(await db.domainEventOutbox.count({ where: { entityType: 'Contest', entityId: contestId } })).toBeGreaterThan(0)
  })

  it('restricts a party electorate using the reproducible membership cutoff', async () => {
    const alice = await campaign(testUserId, 'party-contest-alice')
    const bob = await campaign(testOtherUserId, 'party-contest-bob')
    const category = await contestCategory()
    const party = await db.party.create({ data: { name: 'Test Party', handle: 'contest-test-party' } })
    await db.partyMembership.createMany({
      data: [testUserId, testOtherUserId].map((userId) => ({ partyId: party.id, userId, joinedAt: new Date(Date.now() - 86_400_000) })),
    })

    const create = await app.inject({
      method: 'POST',
      url: '/contests',
      headers: asAdmin(),
      payload: {
        title: 'Party Chair 2026',
        kind: 'OFFICE_ELECTION',
        categoryTopicId: category.id,
        slug: 'party-chair-2026',
        officeTitle: 'Party Chair',
        officeSlug: 'party-chair',
        scopeType: 'PARTY',
        electorateType: 'PARTY_MEMBERS',
        electoratePartyId: party.id,
        nominationStartAt: iso(-172_800_000),
        nominationEndAt: iso(-86_400_000),
        votingStartAt: iso(-3_600_000),
        votingEndAt: iso(3_600_000),
        reviewEndsAt: iso(7_200_000),
        termStartsAt: iso(10_800_000),
        termEndsAt: iso(10_800_000 + 30 * 86_400_000),
        quorum: 1,
      },
    })
    expect(create.statusCode, create.body).toBe(201)
    const contestId = create.json().data.id
    const candidates = [[alice, testUserId], [bob, testOtherUserId]] as const
    const options: any[] = []
    for (const [candidate, ownerId] of candidates) {
      const proposed = await app.inject({ method: 'POST', url: `/contests/${contestId}/options`, headers: asAdmin(), payload: { campaignId: candidate.id } })
      options.push(proposed.json().data)
      await app.inject({ method: 'POST', url: `/contests/${contestId}/options/${proposed.json().data.id}/consent`, headers: asAuth(ownerId), payload: {} })
      const admitted = await app.inject({ method: 'POST', url: `/contests/${contestId}/options/${proposed.json().data.id}/admit`, headers: asAdmin(), payload: {} })
      expect(admitted.statusCode, admitted.body).toBe(200)
    }
    const publish = await app.inject({ method: 'POST', url: `/contests/${contestId}/publish`, headers: asAdmin() })
    expect(publish.statusCode, publish.body).toBe(200)

    const nonMemberEligibility = await app.inject({ method: 'GET', url: `/contests/${contestId}/eligibility`, headers: asAdmin() })
    expect(nonMemberEligibility.statusCode).toBe(200)
    expect(nonMemberEligibility.json().data.ineligibilityCode).toBe('PARTY_MEMBERSHIP_REQUIRED')
    const nonMember = await app.inject({
      method: 'POST', url: `/contests/${contestId}/ballots`, headers: asAdmin(),
      payload: { contestOptionId: options[0].id, requestId: 'non-member-ballot' },
    })
    expect(nonMember.statusCode).toBe(403)
    expect(nonMember.json().code).toBe('VOTER_NOT_ELIGIBLE')

    const member = await app.inject({
      method: 'POST', url: `/contests/${contestId}/ballots`, headers: asAuth(testUserId),
      payload: { contestOptionId: options[0].id, requestId: 'member-ballot' },
    })
    expect(member.statusCode, member.body).toBe(201)
    const storedBallot = await db.contestBallot.findUniqueOrThrow({ where: { id: member.json().data.id } })
    expect(storedBallot.eligibilitySnapshotJson).toMatchObject({ source: 'PARTY_MEMBERS', partyId: party.id })
  })

  it('creates, categorizes, filters, and votes in a preference contest with local options', async () => {
    const category = await contestCategory('elections-music', 'Music')
    const create = await app.inject({ method: 'POST', url: '/contests', headers: asAuth(testUserId), payload: {
      kind: 'PREFERENCE', categoryTopicId: category.id, title: 'Best 1960s Song', slug: 'best-1960s-song',
      description: 'Choose one song.', electorateType: 'ALL_LOGGED_IN_USERS',
      nominationStartAt: iso(-86_400_000), nominationEndAt: iso(3_600_000), votingStartAt: iso(7_200_000),
      votingEndAt: iso(14_400_000), reviewEndsAt: iso(18_000_000), quorum: 1,
    } })
    expect(create.statusCode, create.body).toBe(201)
    expect(create.json().data).toMatchObject({ kind: 'PREFERENCE', office: null, category: { id: category.id, name: 'Music' } })
    const contestId = create.json().data.id

    const optionIds: string[] = []
    for (const label of ['Respect', 'God Only Knows', 'A Change Is Gonna Come']) {
      const option = await app.inject({ method: 'POST', url: `/contests/${contestId}/options`, headers: asAdmin(), payload: { optionType: 'LOCAL_ENTRY', label } })
      expect(option.statusCode, option.body).toBe(201)
      expect(option.json().data).toMatchObject({ campaignId: null, optionType: 'LOCAL_ENTRY', consentStatus: 'NOT_REQUIRED', label })
      optionIds.push(option.json().data.id)
    }
    const publish = await app.inject({ method: 'POST', url: `/contests/${contestId}/publish`, headers: asAdmin() })
    expect(publish.statusCode, publish.body).toBe(200)
    expect(publish.json().data.status).toBe('NOMINATIONS_OPEN')

    const suggestion = await app.inject({ method: 'POST', url: `/contests/${contestId}/options`, headers: asAuth(testOtherUserId), payload: { optionType: 'LOCAL_ENTRY', label: 'What a Wonderful World' } })
    expect(suggestion.statusCode, suggestion.body).toBe(201)
    expect(suggestion.json().data).toMatchObject({ source: 'THIRD_PARTY', admissionStatus: 'ELIGIBLE', consentStatus: 'NOT_REQUIRED' })
    await db.contest.update({ where: { id: contestId }, data: { nominationEndAt: new Date(Date.now() - 7_200_000), votingStartAt: new Date(Date.now() - 3_600_000) } })
    const opened = await app.inject({ method: 'GET', url: `/contests/${contestId}` })
    expect(opened.json().data.status).toBe('OPEN')

    const filtered = await app.inject({ method: 'GET', url: `/contests?kind=PREFERENCE&categoryTopicId=${category.id}` })
    expect(filtered.statusCode, filtered.body).toBe(200)
    expect(filtered.json().data.map((item: any) => item.id)).toContain(contestId)

    const ballot = await app.inject({ method: 'POST', url: `/contests/${contestId}/ballots`, headers: asAuth(testUserId), payload: { contestOptionId: optionIds[0], requestId: 'preference-ballot' } })
    expect(ballot.statusCode, ballot.body).toBe(201)
  })
})
