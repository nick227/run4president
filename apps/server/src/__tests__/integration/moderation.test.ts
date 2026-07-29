// Real-database integration test for Notifications + Moderation
// (packages/api-spec/src/paths/{notifications,reports,moderation}.yaml).
// The developer's explicit requirement was "moderation actions actually
// affecting target entities" — not just recording an action row — so this
// asserts the real structural side effect on the target (Post.moderationState,
// User.suspendedAt), not merely that a 201 came back.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, asAdmin, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('notifications (real database)', () => {
  it('list/unread-count/mark-read, with groupKey collapsing duplicates', async () => {
    // Two notifications sharing a groupKey collapse to the newest; one
    // ungrouped notification always stands alone.
    await db.notification.create({
      data: { userId: testUserId, type: 'NEW_FOLLOW', dedupeKey: 'test-follow-1', title: 'New follower', groupKey: 'follow:campaign-1', createdAt: new Date(Date.now() - 2000) },
    })
    const newestGrouped = await db.notification.create({
      data: { userId: testUserId, type: 'NEW_FOLLOW', dedupeKey: 'test-follow-2', title: 'New follower', groupKey: 'follow:campaign-1', createdAt: new Date(Date.now() - 1000) },
    })
    const ungrouped = await db.notification.create({ data: { userId: testUserId, type: 'SYSTEM', dedupeKey: 'test-system-1', title: 'System notice' } })

    const listRes = await app.inject({ method: 'GET', url: '/notifications', headers: asAuth(testUserId) })
    expect(listRes.statusCode, listRes.body).toBe(200)
    const ids = listRes.json().data.map((n: any) => n.id).sort()
    expect(ids).toEqual([newestGrouped.id, ungrouped.id].sort())

    const unreadRes = await app.inject({ method: 'GET', url: '/notifications/unread-count', headers: asAuth(testUserId) })
    expect(unreadRes.statusCode, unreadRes.body).toBe(200)
    expect(unreadRes.json().data.count).toBe(3) // all 3 rows still exist and are unread, grouping is display-only

    const markReadRes = await app.inject({
      method: 'POST',
      url: '/notifications/read',
      headers: asAuth(testUserId),
      payload: { notificationIds: [ungrouped.id] },
    })
    expect(markReadRes.statusCode, markReadRes.body).toBe(200)

    const afterPartialRead = await app.inject({ method: 'GET', url: '/notifications/unread-count', headers: asAuth(testUserId) })
    expect(afterPartialRead.json().data.count).toBe(2)

    // Omitting notificationIds marks everything read.
    const markAllReadRes = await app.inject({ method: 'POST', url: '/notifications/read', headers: asAuth(testUserId), payload: {} })
    expect(markAllReadRes.statusCode, markAllReadRes.body).toBe(200)
    const afterFullRead = await app.inject({ method: 'GET', url: '/notifications/unread-count', headers: asAuth(testUserId) })
    expect(afterFullRead.json().data.count).toBe(0)

    // Another user's notifications are untouched by testUserId's mark-read.
    await db.notification.create({ data: { userId: testOtherUserId, type: 'SYSTEM', dedupeKey: 'test-system-other', title: 'System notice' } })
    const otherUnreadRes = await app.inject({ method: 'GET', url: '/notifications/unread-count', headers: asAuth(testOtherUserId) })
    expect(otherUnreadRes.json().data.count).toBe(1)
  })
})

describe('moderation (real database)', () => {
  it('report creates/reuses a case -> action actually mutates the target entity, not just the audit trail', async () => {
    const post = await db.post.create({
      data: { authorType: 'CAMPAIGN', format: 'SHORT', body: 'Reported content', moderationState: 'CLEAN' },
    })

    // --- filing a report opens a moderation case ---
    const reportRes = await app.inject({
      method: 'POST',
      url: '/reports',
      headers: asAuth(testUserId),
      payload: { subjectType: 'POST', subjectId: post.id, reasonCategory: 'SPAM' },
    })
    expect(reportRes.statusCode, reportRes.body).toBe(201)
    const caseId = reportRes.json().data.caseId
    expect(caseId).not.toBeNull()

    // --- a second report on the same subject reuses the open case, not a duplicate ---
    const secondReportRes = await app.inject({
      method: 'POST',
      url: '/reports',
      headers: asAuth(testOtherUserId),
      payload: { subjectType: 'POST', subjectId: post.id, reasonCategory: 'HARASSMENT' },
    })
    expect(secondReportRes.statusCode, secondReportRes.body).toBe(201)
    expect(secondReportRes.json().data.caseId).toBe(caseId)
    const caseCount = await db.moderationCase.count({ where: { subjectType: 'POST', subjectId: post.id } })
    expect(caseCount).toBe(1)

    // --- a non-admin cannot see the moderation queue ---
    const nonAdminListRes = await app.inject({ method: 'GET', url: '/moderation/cases', headers: asAuth(testUserId) })
    expect(nonAdminListRes.statusCode).toBe(403)

    const caseDetailRes = await app.inject({ method: 'GET', url: `/moderation/cases/${caseId}`, headers: asAdmin() })
    expect(caseDetailRes.statusCode, caseDetailRes.body).toBe(200)
    expect(caseDetailRes.json().data.status).toBe('OPEN')

    // --- REMOVE_CONTENT actually mutates the Post, not just the case/action rows ---
    const actionRes = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${caseId}/actions`,
      headers: asAdmin(),
      payload: { actionType: 'REMOVE_CONTENT', reasonCode: 'spam-confirmed', targetType: 'POST', targetId: post.id },
    })
    expect(actionRes.statusCode, actionRes.body).toBe(201)
    expect(actionRes.json().data.status).toBe('ACTION_TAKEN')

    const updatedPost = await db.post.findUniqueOrThrow({ where: { id: post.id } })
    expect(updatedPost.moderationState).toBe('REMOVED')
    expect(updatedPost.deletedAt).not.toBeNull()

    const auditRows = await db.auditEvent.findMany({ where: { subjectType: 'POST', subjectId: post.id } })
    expect(auditRows).toHaveLength(1)
    expect(auditRows[0]?.actorId).toBe(testAdminUserId)

    // --- SUSPEND_USER on a different target actually suspends that user ---
    const suspendableUser = await db.user.create({ data: { email: 'suspend-me@test.local', passwordHash: 'x' } })
    const userCase = await db.moderationCase.create({ data: { subjectType: 'USER', subjectId: suspendableUser.id } })
    const suspendActionRes = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${userCase.id}/actions`,
      headers: asAdmin(),
      payload: { actionType: 'SUSPEND_USER', targetType: 'USER', targetId: suspendableUser.id },
    })
    expect(suspendActionRes.statusCode, suspendActionRes.body).toBe(201)
    const suspendedUser = await db.user.findUniqueOrThrow({ where: { id: suspendableUser.id } })
    expect(suspendedUser.suspendedAt).not.toBeNull()

    // --- retried request with the same requestId does not double-apply ---
    const secondCase = await db.moderationCase.create({ data: { subjectType: 'POST', subjectId: post.id } })
    const idempotentPayload = { requestId: 'retry-key-1', actionType: 'WARN', targetType: 'POST', targetId: post.id }
    const firstAttempt = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${secondCase.id}/actions`,
      headers: asAdmin(),
      payload: idempotentPayload,
    })
    expect(firstAttempt.statusCode, firstAttempt.body).toBe(201)
    const retryAttempt = await app.inject({
      method: 'POST',
      url: `/moderation/cases/${secondCase.id}/actions`,
      headers: asAdmin(),
      payload: idempotentPayload,
    })
    expect(retryAttempt.statusCode, retryAttempt.body).toBe(201)
    const actionCount = await db.moderationAction.count({ where: { requestId: 'retry-key-1' } })
    expect(actionCount).toBe(1)
  })
})
