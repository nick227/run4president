// Real-database integration test for the primary civic loop this phase
// implemented: register -> launch a campaign -> vote (with real concurrency
// contention) -> participate in a poll (with revision) -> read the River.
//
// Unlike the generated contract tests in src/__tests__/contract/, this file
// is hand-written and runs against a real Postgres connection (same DB the
// rest of the suite uses) via `pnpm --filter server test:db`. It exists to
// prove the loop end-to-end, not to enumerate every operation.
//
// DB cleanliness: setup.ts's shared afterEach TRUNCATEs every table, and
// buildTestApp()'s beforeEach reseeds the three fixture users — both apply
// here automatically via the `../helpers` import, so there's no separate
// "clean the database" step in this file.
//
// Auth choice: registration goes through the real POST /auth/register (real
// AuthService, real bcrypt, a real User row) so that write path is actually
// exercised. Everything after that uses the test harness's `asAuth(userId)`
// shortcut rather than the Set-Cookie session it issued — the harness's
// fake bearerAuth only understands "Bearer <userId>", not real session
// cookies (see helpers/index.ts). Re-plumbing full cookie-session auth into
// the test harness is a separate concern from proving the civic loop works.
import { describe, it, expect } from 'vitest'
import { db } from '@project/db'
import { buildTestApp, asAuth } from '../helpers'

const app = buildTestApp()

async function registerUser(email: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password: 'correct-horse-battery-staple' },
  })
  expect(res.statusCode, `register ${email}: ${res.body}`).toBe(201)
  return res.json().data as { id: string; email: string }
}

describe('civic loop (real database)', () => {
  it('register -> launch campaign -> vote under contention -> poll revision/completion -> river read', async () => {
    // --- register two real users ---
    const candidate = await registerUser('candidate@civic-loop.test')
    const voter = await registerUser('voter@civic-loop.test')

    // --- candidate creates and launches a campaign ---
    const createRes = await app.inject({
      method: 'POST',
      url: '/campaigns',
      headers: asAuth(candidate.id),
      payload: { handle: 'civic-loop-candidate', publicName: 'Civic Loop Candidate' },
    })
    expect(createRes.statusCode, createRes.body).toBe(201)
    const campaign = createRes.json().data

    const launchRes = await app.inject({
      method: 'POST',
      url: `/campaigns/${campaign.id}/launch`,
      headers: asAuth(candidate.id),
    })
    expect(launchRes.statusCode, launchRes.body).toBe(200)
    expect(launchRes.json().data.status).toBe('ACTIVE')

    // --- vote eligibility before any vote ---
    const eligibleBefore = await app.inject({
      method: 'GET',
      url: `/campaigns/${campaign.id}/votes/eligibility`,
      headers: asAuth(voter.id),
    })
    expect(eligibleBefore.statusCode, eligibleBefore.body).toBe(200)
    expect(eligibleBefore.json().data.canVoteNow).toBe(true)

    // --- concurrent votes: exactly one may be accepted ---
    // Exercises VotingService's pg_advisory_xact_lock guard for real — this
    // is the one behavior that cannot be honestly claimed proven without a
    // live database and genuine concurrent requests.
    const CONCURRENCY = 8
    const voteResponses = await Promise.all(
      Array.from({ length: CONCURRENCY }, () =>
        app.inject({
          method: 'POST',
          url: `/campaigns/${campaign.id}/votes`,
          headers: asAuth(voter.id),
        }),
      ),
    )
    const accepted = voteResponses.filter((r) => r.statusCode === 201)
    const cooldownRejected = voteResponses.filter((r) => r.statusCode === 429)
    expect(accepted.length, JSON.stringify(voteResponses.map((r) => [r.statusCode, r.body]))).toBe(1)
    expect(cooldownRejected.length).toBe(CONCURRENCY - 1)
    for (const r of cooldownRejected) {
      expect(r.json().code).toBe('COOLDOWN_ACTIVE')
    }

    // Verify against the database directly, not just the HTTP responses —
    // the whole point is that only one row was ever really accepted.
    const acceptedVoteRows = await db.candidateVote.count({
      where: { voterId: voter.id, campaignId: campaign.id, decision: 'ACCEPTED' },
    })
    expect(acceptedVoteRows).toBe(1)

    const eligibleAfter = await app.inject({
      method: 'GET',
      url: `/campaigns/${campaign.id}/votes/eligibility`,
      headers: asAuth(voter.id),
    })
    expect(eligibleAfter.json().data.canVoteNow).toBe(false)
    expect(eligibleAfter.json().data.nextEligibleAt).not.toBeNull()

    // --- poll: create (with a directly-seeded Question — see file header on
    // why this doesn't rely on prisma/seed.ts having been run out-of-band),
    // publish, respond, revise, complete ---
    const question = await db.question.create({
      data: {
        code: 'civic-loop-test-question',
        version: 1,
        wording: 'Do you support this test?',
        answerType: 'YES_NO',
        status: 'ACTIVE',
      },
    })

    const createPollRes = await app.inject({
      method: 'POST',
      url: '/polls',
      headers: asAuth(candidate.id),
      payload: {
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaign.id,
        allowRevision: true,
        resultVisibility: 'LIVE',
        questions: [{ questionVersionId: question.id, order: 1 }],
      },
    })
    expect(createPollRes.statusCode, createPollRes.body).toBe(201)
    const poll = createPollRes.json().data
    const pollQuestionId = poll.questions[0].id

    const publishRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/publish`,
      headers: asAuth(candidate.id),
    })
    expect(publishRes.statusCode, publishRes.body).toBe(200)
    expect(publishRes.json().data.status).toBe('ACTIVE')

    // Regression guard: getMyPollResponse's `data` field used `$ref` +
    // sibling `nullable: true`, which fast-json-stringify silently
    // coerces to `{}` instead of a real `null` — the same bug class as
    // RiverItem.renderPayload/PollResults.tally being stripped, just a
    // different trigger. Confirmed live and fixed with an allOf-wrapped
    // $ref instead (see polls.yaml's comment). Asserting strict null here,
    // not just falsy, so `{}` regressing back in can never pass silently.
    const noResponseYetRes = await app.inject({
      method: 'GET',
      url: `/polls/${poll.id}/responses/me`,
      headers: asAuth(voter.id),
    })
    expect(noResponseYetRes.statusCode, noResponseYetRes.body).toBe(200)
    expect(noResponseYetRes.json().data).toBeNull()

    const startResponseRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses`,
      headers: asAuth(voter.id),
    })
    expect(startResponseRes.statusCode, startResponseRes.body).toBe(201)
    const pollResponse = startResponseRes.json().data

    const firstAnswerRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${pollResponse.id}/answers?pollQuestionId=${pollQuestionId}`,
      headers: asAuth(voter.id),
      payload: { valueJson: true },
    })
    expect(firstAnswerRes.statusCode, firstAnswerRes.body).toBe(201)
    expect(firstAnswerRes.json().data.revision).toBe(1)
    expect(firstAnswerRes.json().data.isCurrent).toBe(true)

    // --- revise the answer ---
    const revisedAnswerRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${pollResponse.id}/answers?pollQuestionId=${pollQuestionId}`,
      headers: asAuth(voter.id),
      payload: { valueJson: false },
    })
    expect(revisedAnswerRes.statusCode, revisedAnswerRes.body).toBe(201)
    expect(revisedAnswerRes.json().data.revision).toBe(2)
    expect(revisedAnswerRes.json().data.isCurrent).toBe(true)

    // Exactly one current answer for this (response, question) pair, and it
    // must be the revision — the original row must still exist
    // (append-only) but flipped to isCurrent=false.
    const answerRows = await db.pollAnswer.findMany({
      where: { pollResponseId: pollResponse.id, pollQuestionId },
      orderBy: { revision: 'asc' },
    })
    expect(answerRows).toHaveLength(2)
    expect(answerRows[0]?.isCurrent).toBe(false)
    expect(answerRows[1]?.isCurrent).toBe(true)
    expect(answerRows[1]?.valueJson).toBe(false)

    // --- complete the response ---
    const completeRes = await app.inject({
      method: 'POST',
      url: `/polls/${poll.id}/responses/${pollResponse.id}/complete`,
      headers: asAuth(voter.id),
    })
    expect(completeRes.statusCode, completeRes.body).toBe(200)
    expect(completeRes.json().data.status).toBe('COMPLETED')

    // --- poll results: regression guard for the fast-json-stringify bug
    // where a bare `type: object` schema (no declared properties, no
    // additionalProperties: true) silently strips every key from the
    // response, turning a real tally into {}. Asserting exact content here
    // — not just status code — means that stripping can never regress
    // silently. The only current answer is the revised `false`, so the
    // tally must show exactly one vote for the "false" key.
    const resultsRes = await app.inject({
      method: 'GET',
      url: `/polls/${poll.id}/results`,
      headers: asAuth(voter.id),
    })
    expect(resultsRes.statusCode, resultsRes.body).toBe(200)
    const resultsBody = resultsRes.json().data
    expect(resultsBody.questions).toHaveLength(1)
    expect(resultsBody.questions[0].pollQuestionId).toBe(pollQuestionId)
    expect(resultsBody.questions[0].tally).toEqual({ false: 1 })

    // --- River read path ---
    // No projection worker exists yet (see RiverService's header comment) —
    // the vote/poll activity above was never projected into RiverItem, so
    // inserting a row directly is the only way to exercise the read path.
    // This also doubles as the renderPayload regression guard: a bare
    // `type: object` schema strips every key on the wire, so asserting the
    // full object comes back intact is what catches that bug class.
    const renderPayload = {
      creator: { campaignId: campaign.id, publicName: 'Civic Loop Candidate' },
      excerpt: 'Civic Loop Candidate just launched their campaign.',
      actions: ['vote', 'follow'],
    }
    const outboxEvent = await db.domainEventOutbox.create({
      data: {
        eventType: 'CampaignLaunched',
        entityType: 'CAMPAIGN',
        entityId: campaign.id,
        entityVersion: 1,
        correlationId: `civic-loop-test:${campaign.id}`,
        payloadJson: { campaignId: campaign.id },
      },
    })
    const riverItem = await db.riverItem.create({
      data: {
        sourceEntityType: 'CAMPAIGN',
        sourceEntityId: campaign.id,
        sourceEntityVersion: 1,
        creatorType: 'CAMPAIGN',
        creatorCampaignId: campaign.id,
        publishedAt: new Date(),
        visibility: 'PUBLIC',
        renderKind: 'CAMPAIGN_LAUNCHED',
        renderPayloadJson: renderPayload,
        dedupeKey: `civic-loop-test:${campaign.id}`,
        producingEventId: outboxEvent.id,
      },
    })

    const riverRes = await app.inject({
      method: 'GET',
      url: '/river',
      headers: asAuth(voter.id),
    })
    expect(riverRes.statusCode, riverRes.body).toBe(200)
    const riverBody = riverRes.json()
    expect(Array.isArray(riverBody.data)).toBe(true)
    expect(riverBody.meta).toEqual({ hasMore: false, nextCursor: null })
    const seededItem = riverBody.data.find((item: { id: string }) => item.id === riverItem.id)
    expect(seededItem, JSON.stringify(riverBody.data)).toBeDefined()
    expect(seededItem.renderPayload).toEqual(renderPayload)
  })
})
