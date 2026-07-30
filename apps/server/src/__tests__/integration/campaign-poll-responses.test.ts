// Real-database integration test for "how a candidate answered various
// polls" surfaced on their own profile (packages/api-spec/src/paths/campaigns.yaml#/pollResponses,
// CampaignService.listPollResponses). The load-bearing behavior here is the
// privacy filter, not the happy path: PollResponse always stores
// respondentId regardless of the poll's identityDisclosure
// (05_DOMAIN_MODEL.md — that's confidential, not anonymous), so this
// endpoint must never attribute a PRIVATE_TO_PLATFORM or PSEUDONYMOUS
// response to the candidate publicly, even though the row exists in the
// same table as a PUBLIC one.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, asAdmin, testUserId } from '../helpers'

const app = buildTestApp()

// PLATFORM-owned polls require admin/moderator (PollService.create) — an
// admin creates and publishes each poll here, the candidate (testUserId)
// is the one who responds. Any candidate answering a platform poll is the
// realistic case this feature is actually about.
async function completePoll(
  respondentId: string,
  pollOpts: { identityDisclosure: 'PUBLIC' | 'PRIVATE_TO_PLATFORM' | 'PSEUDONYMOUS'; visibility?: string },
  answerValue: unknown,
) {
  const question = await db.question.create({
    data: {
      code: `poll-responses-test-${Math.random()}`,
      version: 1,
      wording: 'Do you support this test?',
      answerType: 'YES_NO',
      status: 'ACTIVE',
    },
  })

  const createRes = await app.inject({
    method: 'POST',
    url: '/polls',
    headers: asAdmin(),
    payload: {
      ownerType: 'PLATFORM',
      purpose: 'Poll-responses privacy test',
      identityDisclosure: pollOpts.identityDisclosure,
      questions: [{ questionVersionId: question.id, order: 1 }],
    },
  })
  expect(createRes.statusCode, createRes.body).toBe(201)
  const poll = createRes.json().data

  if (pollOpts.visibility) {
    await db.poll.update({ where: { id: poll.id }, data: { visibility: pollOpts.visibility as any } })
  }

  await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAdmin() })

  const startRes = await app.inject({
    method: 'POST',
    url: `/polls/${poll.id}/responses`,
    headers: asAuth(respondentId),
  })
  const response = startRes.json().data

  await app.inject({
    method: 'POST',
    url: `/polls/${poll.id}/responses/${response.id}/answers?pollQuestionId=${poll.questions[0].id}`,
    headers: asAuth(respondentId),
    payload: { valueJson: answerValue },
  })

  await app.inject({
    method: 'POST',
    url: `/polls/${poll.id}/responses/${response.id}/complete`,
    headers: asAuth(respondentId),
  })

  return { poll, question }
}

describe('campaign poll responses (real database)', () => {
  it('publishes the latest revision of a completed onboarding response', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'revision-candidate',
        publicName: 'Revision Candidate',
      },
    })
    const question = await db.question.create({
      data: {
        code: 'political-direction-revision',
        version: 1,
        wording: 'Choose a direction',
        answerType: 'SINGLE_CHOICE',
        optionsJson: [
          { value: 'first', label: 'First' },
          { value: 'second', label: 'Second' },
        ],
        status: 'ACTIVE',
      },
    })
    const createRes = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAdmin(),
      payload: {
        ownerType: 'PLATFORM',
        purpose: 'Political direction',
        identityDisclosure: 'PUBLIC',
        allowRevision: true,
        questions: [{ questionVersionId: question.id, order: 1 }],
      },
    })
    expect(createRes.statusCode, createRes.body).toBe(201)
    const poll = createRes.json().data
    await db.poll.update({ where: { id: poll.id }, data: { slug: 'political-direction' } })
    await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAdmin() })

    const startRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses`,
      headers: asAuth(testUserId),
    })
    const response = startRes.json().data
    const answerUrl =
      `/polls/${poll.id}/responses/${response.id}/answers?pollQuestionId=${poll.questions[0].id}`

    const first = await app.inject({
      method: 'POST',
      url: answerUrl,
      headers: asAuth(testUserId),
      payload: { valueJson: { choice: 'first' } },
    })
    expect(first.statusCode, first.body).toBe(201)

    const revised = await app.inject({
      method: 'POST',
      url: answerUrl,
      headers: asAuth(testUserId),
      payload: { valueJson: { choice: 'second' } },
    })
    expect(revised.statusCode, revised.body).toBe(201)

    const complete = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${response.id}/complete`,
      headers: asAuth(testUserId),
    })
    expect(complete.statusCode, complete.body).toBe(200)

    const profile = await app.inject({
      method: 'GET',
      url: `/campaigns/${campaign.id}/poll-responses`,
    })
    expect(profile.statusCode, profile.body).toBe(200)
    expect(profile.json().data[0]).toMatchObject({
      pollSlug: 'political-direction',
      answers: [
        expect.objectContaining({
          valueJson: { choice: 'second' },
        }),
      ],
    })
  })

  it('only PUBLIC-identityDisclosure, publicly-visible completed responses are attributed to the candidate', async () => {
    const campaign = await db.campaign.create({
      data: { ownerId: testUserId, handle: 'poll-answers-candidate', publicName: 'Poll Answers Candidate' },
    })

    const publicPoll = await completePoll(testUserId, { identityDisclosure: 'PUBLIC' }, true)
    await completePoll(testUserId, { identityDisclosure: 'PRIVATE_TO_PLATFORM' }, false)
    await completePoll(testUserId, { identityDisclosure: 'PSEUDONYMOUS' }, false)
    // Publicly-disclosed in principle, but restricted to party members —
    // must not leak onto a public profile page either.
    await completePoll(testUserId, { identityDisclosure: 'PUBLIC', visibility: 'PARTY_MEMBERS' }, false)

    const res = await app.inject({
      method: 'GET',
      url: `/campaigns/${campaign.id}/poll-responses`,
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()

    expect(body.data).toHaveLength(1)
    expect(body.data[0].pollId).toBe(publicPoll.poll.id)
    expect(body.data[0].answers).toHaveLength(1)
    expect(body.data[0].answers[0]).toMatchObject({
      wording: 'Do you support this test?',
      answerType: 'YES_NO',
      valueJson: true,
    })

    // The excluded responses are real rows, not absent ones — proving this
    // is a deliberate filter, not an accident of missing data.
    const totalCompletedResponses = await db.pollResponse.count({ where: { respondentId: testUserId, status: 'COMPLETED' } })
    expect(totalCompletedResponses).toBe(4)
  })

  it('an in-progress (not yet completed) response is never shown', async () => {
    const campaign = await db.campaign.create({
      data: { ownerId: testUserId, handle: 'poll-answers-candidate-2', publicName: 'Poll Answers Candidate 2' },
    })

    const question = await db.question.create({
      data: { code: 'poll-responses-in-progress', version: 1, wording: 'In progress?', answerType: 'YES_NO', status: 'ACTIVE' },
    })
    const createRes = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAdmin(),
      payload: { ownerType: 'PLATFORM', identityDisclosure: 'PUBLIC', questions: [{ questionVersionId: question.id, order: 1 }] },
    })
    const poll = createRes.json().data
    await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAdmin() })
    await app.inject({ method: 'POST', url: `/polls/${poll.id}/responses`, headers: asAuth(testUserId) })

    const res = await app.inject({ method: 'GET', url: `/campaigns/${campaign.id}/poll-responses` })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().data).toHaveLength(0)
  })
})
