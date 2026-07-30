import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth, testAdminUserId, testOtherUserId, testUserId } from '../helpers'

const app = buildTestApp()

// Valid 1x1 transparent PNG — same fixture used elsewhere in this suite.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

async function createCampaign(ownerId = testUserId, suffix = 'owner') {
  return db.campaign.create({
    data: {
      ownerId,
      handle: `poll-builder-${suffix}-${crypto.randomUUID().slice(0, 8)}`,
      publicName: `Poll Builder ${suffix}`,
      status: 'ACTIVE',
      launchedAt: new Date(),
    },
  })
}

async function uploadImage(userId: string) {
  const issued = await app.inject({
    method: 'POST',
    url: '/media/uploads',
    headers: asAuth(userId),
    payload: { kind: 'IMAGE', filename: 'answer.png', contentType: 'image/png' },
  })
  expect(issued.statusCode, issued.body).toBe(201)
  const mediaId = issued.json().data.mediaId as string

  const uploaded = await app.inject({
    method: 'PUT',
    url: `/media/${mediaId}/content`,
    headers: asAuth(userId),
    payload: { contentBase64: PNG_BASE64, contentType: 'image/png' },
  })
  expect(uploaded.statusCode, uploaded.body).toBe(200)

  const completed = await app.inject({
    method: 'POST',
    url: `/media/${mediaId}/complete`,
    headers: asAuth(userId),
    payload: { width: 1, height: 1 },
  })
  expect(completed.statusCode, completed.body).toBe(200)
  return mediaId
}

describe('simple poll builder (inline, self-authored questions)', () => {
  it('creates an ordered multi-question poll with a free-text question and uses the default public audience', async () => {
    const campaign = await createCampaign(testUserId, 'multi-question-text')
    const created = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        purpose: 'Community priorities',
        questions: [
          {
            order: 0,
            newQuestion: {
              wording: 'Which issue comes first?',
              answerType: 'SINGLE_CHOICE',
              options: [{ label: 'Housing' }, { label: 'Transit' }],
            },
          },
          {
            order: 1,
            newQuestion: {
              wording: 'What should we know?',
              answerType: 'LONG_TEXT',
            },
          },
        ],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const poll = created.json().data
    expect(poll.audience).toBe('PUBLIC')
    expect(poll.visibility).toBe('PUBLIC')
    expect(poll.questions.map((question: any) => question.order)).toEqual([0, 1])
    expect(poll.questions.map((question: any) => question.question.answerType)).toEqual([
      'SINGLE_CHOICE',
      'LONG_TEXT',
    ])

    const published = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/publish`,
      headers: asAuth(testUserId),
    })
    expect(published.statusCode, published.body).toBe(200)

    const inlineVote = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { choice: '0' } },
    })
    expect(inlineVote.statusCode, inlineVote.body).toBe(409)

    const started = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses`,
      headers: asAuth(testOtherUserId),
      payload: {},
    })
    expect(started.statusCode, started.body).toBe(201)
    const responseId = started.json().data.id
    const textQuestionId = poll.questions[1].id

    const blankText = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${responseId}/answers?pollQuestionId=${textQuestionId}`,
      headers: asAuth(testOtherUserId),
      payload: { valueJson: { text: '   ' }, requestId: crypto.randomUUID() },
    })
    expect(blankText.statusCode, blankText.body).toBe(400)

    const textAnswer = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${responseId}/answers?pollQuestionId=${textQuestionId}`,
      headers: asAuth(testOtherUserId),
      payload: { valueJson: { text: 'More frequent buses after 8 p.m.' }, requestId: crypto.randomUUID() },
    })
    expect(textAnswer.statusCode, textAnswer.body).toBe(201)
    expect(textAnswer.json().data.valueJson).toEqual({ text: 'More frequent buses after 8 p.m.' })
  })

  it('creates a SINGLE_CHOICE poll with per-option images, publishes it in one step, and serves it back with resolved image URLs', async () => {
    const campaign = await createCampaign(testUserId, 'single')
    const imageMediaId = await uploadImage(testUserId)

    const created = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        purpose: 'Best pizza topping?',
        description: 'A very important civic question.',
        audience: 'PUBLIC',
        questions: [{
          order: 0,
          newQuestion: {
            wording: 'Best pizza topping?',
            answerType: 'SINGLE_CHOICE',
            options: [
              { label: 'Pepperoni', imageMediaId },
              { label: 'Mushroom' },
            ],
          },
        }],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const poll = created.json().data
    expect(poll.status).toBe('DRAFT')
    expect(poll.visibility).toBe('PUBLIC')

    const publish = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/publish`,
      headers: asAuth(testUserId),
    })
    expect(publish.statusCode, publish.body).toBe(200)
    expect(publish.json().data.status).toBe('ACTIVE')

    const fetched = await app.inject({ method: 'GET', url: `/polls/${poll.id}` })
    expect(fetched.statusCode, fetched.body).toBe(200)
    const fetchedPoll = fetched.json().data
    expect(fetchedPoll.description).toBe('A very important civic question.')
    expect(fetchedPoll.questions).toHaveLength(1)
    const question = fetchedPoll.questions[0].question
    expect(question.answerType).toBe('SINGLE_CHOICE')
    expect(question.options).toHaveLength(2)
    const pepperoni = question.options.find((o: any) => o.label === 'Pepperoni')
    expect(pepperoni.imageUrl).toBeTruthy()
    const mushroom = question.options.find((o: any) => o.label === 'Mushroom')
    expect(mushroom.imageUrl).toBeNull()
  })

  it('enforces maxSelections on a MULTIPLE_CHOICE poll and tallies results per option, not per combination', async () => {
    const campaign = await createCampaign(testUserId, 'multi')
    const created = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        purpose: 'Pick your top issues',
        audience: 'PUBLIC',
        resultVisibility: 'LIVE',
        questions: [{
          order: 0,
          config: { maxSelections: 2 },
          newQuestion: {
            wording: 'Pick your top issues',
            answerType: 'MULTIPLE_CHOICE',
            options: [{ label: 'Economy' }, { label: 'Climate' }, { label: 'Healthcare' }],
          },
        }],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const poll = created.json().data
    const questionId = poll.questions[0].id
    const options = poll.questions[0].question.options as Array<{ value: string; label: string }>
    const economy = options.find((o) => o.label === 'Economy')!.value
    const climate = options.find((o) => o.label === 'Climate')!.value
    const healthcare = options.find((o) => o.label === 'Healthcare')!.value

    await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAuth(testUserId) })

    const overLimit = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { choice: [economy, climate, healthcare] } },
    })
    expect(overLimit.statusCode, overLimit.body).toBe(400)

    const vote1 = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { choice: [economy, climate] } },
    })
    expect(vote1.statusCode, vote1.body).toBe(200)

    const vote2 = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { choice: [economy] } },
    })
    expect(vote2.statusCode, vote2.body).toBe(200)

    const results = await app.inject({ method: 'GET', url: `/polls/${poll.id}/results` })
    expect(results.statusCode, results.body).toBe(200)
    const tally = results.json().data.questions.find((q: any) => q.pollQuestionId === questionId).tally
    expect(tally[JSON.stringify({ choice: economy })]).toBe(2)
    expect(tally[JSON.stringify({ choice: climate })]).toBe(1)
    expect(tally[JSON.stringify({ choice: healthcare })] ?? 0).toBe(0)
  })

  it('creates a RATING poll on a 1–10 scale and validates answers against it', async () => {
    const campaign = await createCampaign(testUserId, 'rating')
    const created = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        purpose: 'Rate the debate',
        audience: 'PUBLIC',
        questions: [{ order: 0, newQuestion: { wording: 'Rate the debate', answerType: 'RATING', ratingMax: 10 } }],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const poll = created.json().data
    expect(poll.questions[0].question.options).toHaveLength(10)
    await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAuth(testUserId) })

    const tooHigh = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 11 } },
    })
    expect(tooHigh.statusCode, tooHigh.body).toBe(400)

    const ok = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/vote`,
      headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 9 } },
    })
    expect(ok.statusCode, ok.body).toBe(200)
  })

  it('tallies RATING results correctly on both a 1–5 and a 1–10 scale, and returns an empty (not crashing) tally with zero votes', async () => {
    // One campaign reused for both polls — Campaign.ownerId is unique, a
    // user can only own one campaign.
    const campaign = await createCampaign(testUserId, 'rating-results')
    async function ratingPoll(ratingMax: 5 | 10) {
      const created = await app.inject({
        method: 'POST',
        url: '/polls',
        headers: asAuth(testUserId),
        payload: {
          ownerType: 'CAMPAIGN',
          ownerCampaignId: campaign.id,
          purpose: `Rate 1-${ratingMax}`,
          audience: 'PUBLIC',
          resultVisibility: 'LIVE',
          questions: [{ order: 0, newQuestion: { wording: `Rate 1-${ratingMax}`, answerType: 'RATING', ratingMax } }],
        },
      })
      expect(created.statusCode, created.body).toBe(201)
      return created.json().data
    }

    // Zero-vote state: results must come back with an empty tally, not throw.
    const fivePoll = await ratingPoll(5)
    await app.inject({ method: 'POST', url: `/polls/${fivePoll.id}/publish`, headers: asAuth(testUserId) })
    const zeroVoteResults = await app.inject({ method: 'GET', url: `/polls/${fivePoll.id}/results` })
    expect(zeroVoteResults.statusCode, zeroVoteResults.body).toBe(200)
    const zeroVoteBody = zeroVoteResults.json().data
    expect(zeroVoteBody.sampleSize).toBe(0)
    expect(zeroVoteBody.questions[0].tally).toEqual({})

    // Two votes on the 1-5 scale.
    await app.inject({
      method: 'POST', url: `/polls/${fivePoll.id}/vote`, headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 2 } },
    })
    await app.inject({
      method: 'POST', url: `/polls/${fivePoll.id}/vote`, headers: asAuth(testAdminUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 5 } },
    })
    const fiveResults = await app.inject({ method: 'GET', url: `/polls/${fivePoll.id}/results` })
    expect(fiveResults.statusCode, fiveResults.body).toBe(200)
    const fiveTally = fiveResults.json().data.questions[0].tally
    expect(fiveResults.json().data.sampleSize).toBe(2)
    expect(fiveTally[JSON.stringify({ value: 2 })]).toBe(1)
    expect(fiveTally[JSON.stringify({ value: 5 })]).toBe(1)
    expect(fiveTally[JSON.stringify({ value: 3 })]).toBeUndefined()

    // A value valid on the 1-10 scale but out of range on 1-5 must reject —
    // proves the two scales don't share a hardcoded bound.
    const tenPoll = await ratingPoll(10)
    await app.inject({ method: 'POST', url: `/polls/${tenPoll.id}/publish`, headers: asAuth(testUserId) })
    const rejectedOnFive = await app.inject({
      method: 'POST', url: `/polls/${fivePoll.id}/vote`, headers: asAuth(testUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 8 } },
    })
    expect(rejectedOnFive.statusCode, rejectedOnFive.body).toBe(400)
    const acceptedOnTen = await app.inject({
      method: 'POST', url: `/polls/${tenPoll.id}/vote`, headers: asAuth(testUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 8 } },
    })
    expect(acceptedOnTen.statusCode, acceptedOnTen.body).toBe(200)
    await app.inject({
      method: 'POST', url: `/polls/${tenPoll.id}/vote`, headers: asAuth(testOtherUserId),
      payload: { requestId: crypto.randomUUID(), valueJson: { value: 1 } },
    })
    const tenResults = await app.inject({ method: 'GET', url: `/polls/${tenPoll.id}/results` })
    const tenTally = tenResults.json().data.questions[0].tally
    expect(tenResults.json().data.sampleSize).toBe(2)
    expect(tenTally[JSON.stringify({ value: 8 })]).toBe(1)
    expect(tenTally[JSON.stringify({ value: 1 })]).toBe(1)
    expect(tenTally[JSON.stringify({ value: 10 })]).toBeUndefined()
  })

  it('keeps an AUTHENTICATED-visibility poll hidden from anonymous callers but readable by any logged-in user and its owner before publish', async () => {
    const campaign = await createCampaign(testUserId, 'auth-only')
    const created = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        purpose: 'Members only pulse check',
        audience: 'AUTHENTICATED',
        questions: [{ order: 0, newQuestion: { wording: 'Members only pulse check', answerType: 'RATING', ratingMax: 5 } }],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const poll = created.json().data
    expect(poll.audience).toBe('AUTHENTICATED')
    expect(poll.visibility).toBe('AUTHENTICATED')

    // Still DRAFT — owner can fetch it to publish, anonymous cannot.
    const ownerDraftRead = await app.inject({ method: 'GET', url: `/polls/${poll.id}`, headers: asAuth(testUserId) })
    expect(ownerDraftRead.statusCode, ownerDraftRead.body).toBe(200)
    const anonDraftRead = await app.inject({ method: 'GET', url: `/polls/${poll.id}` })
    expect(anonDraftRead.statusCode).toBe(404)

    await app.inject({ method: 'POST', url: `/polls/${poll.id}/publish`, headers: asAuth(testUserId) })

    const anonRead = await app.inject({ method: 'GET', url: `/polls/${poll.id}` })
    expect(anonRead.statusCode).toBe(404)
    const memberRead = await app.inject({ method: 'GET', url: `/polls/${poll.id}`, headers: asAuth(testOtherUserId) })
    expect(memberRead.statusCode, memberRead.body).toBe(200)

    const anonList = await app.inject({ method: 'GET', url: '/polls' })
    expect(anonList.statusCode).toBe(200)
    expect(anonList.json().data.some((p: any) => p.id === poll.id)).toBe(false)
    const memberList = await app.inject({ method: 'GET', url: '/polls', headers: asAuth(testOtherUserId) })
    expect(memberList.json().data.some((p: any) => p.id === poll.id)).toBe(true)
  })

  it('rejects a choice question with a blank answer (no text and no image) and a question mixing questionVersionId with newQuestion', async () => {
    const campaign = await createCampaign(testUserId, 'invalid')
    const blankAnswer = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        questions: [{
          order: 0,
          newQuestion: { wording: 'x', answerType: 'SINGLE_CHOICE', options: [{ label: '' }, { label: 'Only one real answer' }] },
        }],
      },
    })
    expect(blankAnswer.statusCode, blankAnswer.body).toBe(400)

    const existingQuestion = await db.question.create({
      data: { code: `poll-builder-mixed-${crypto.randomUUID()}`, version: 1, wording: 'x', answerType: 'YES_NO', status: 'ACTIVE' },
    })
    const mixed = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(testUserId),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        questions: [{
          order: 0,
          questionVersionId: existingQuestion.id,
          newQuestion: { wording: 'x', answerType: 'RATING', ratingMax: 5 },
        }],
      },
    })
    expect(mixed.statusCode, mixed.body).toBe(400)
  })
})
