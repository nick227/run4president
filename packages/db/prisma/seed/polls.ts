import { db } from '../../src/client'
import type { SeededUser } from './users'
import { SEED_NOW, daysAgo, faker, pickN } from './data'

type QuestionRow = Awaited<ReturnType<typeof db.question.findFirstOrThrow>>
type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>
type PartyRow = Awaited<ReturnType<typeof db.party.findFirstOrThrow>>

// Matches the valueJson shapes PollService/AnswerControl actually read —
// {choice}/{value}/{text} — so seeded answers look like real submissions,
// not synthetic-looking data.
function synthesizeValue(question: QuestionRow): unknown {
  const options = Array.isArray(question.optionsJson) ? (question.optionsJson as Array<{ value: string }>) : null
  switch (question.answerType) {
    case 'YES_NO':
      return { choice: faker.helpers.arrayElement(['YES', 'NO']) }
    case 'SINGLE_CHOICE':
      return { choice: options ? faker.helpers.arrayElement(options).value : 'unknown' }
    case 'MULTIPLE_CHOICE':
      return { choice: options ? faker.helpers.arrayElements(options, { min: 1, max: 2 }).map((o) => o.value) : [] }
    case 'SCALE':
      return { value: faker.number.int({ min: 1, max: 5 }) }
    case 'NUMERIC':
      return { value: faker.number.int({ min: 0, max: 40 }) }
    case 'RANKING':
      return { choice: options ? faker.helpers.shuffle(options.map((o) => o.value)) : [] }
    case 'SHORT_TEXT':
      return { text: faker.lorem.sentence() }
    case 'LONG_TEXT':
      return { text: faker.lorem.paragraph() }
    default:
      return { text: faker.lorem.sentence() }
  }
}

async function seedResponses(
  poll: Awaited<ReturnType<typeof db.poll.create>>,
  pollQuestions: Array<{ id: string; question: QuestionRow }>,
  respondents: SeededUser[],
  opts: { completedRatio?: number } = {},
) {
  const completedRatio = opts.completedRatio ?? 0.8
  let responseCount = 0
  let answerCount = 0

  for (const respondent of respondents) {
    const isCompleted = faker.datatype.boolean({ probability: completedRatio })
    const status = isCompleted
      ? 'COMPLETED'
      : faker.datatype.boolean({ probability: 0.5 })
        ? 'IN_PROGRESS'
        : 'ABANDONED'
    const startedAt = faker.date.recent({ days: 45, refDate: SEED_NOW })

    const response = await db.pollResponse.create({
      data: {
        pollId: poll.id,
        respondentId: respondent.id,
        status,
        startedAt,
        completedAt: isCompleted ? faker.date.soon({ days: 1, refDate: startedAt }) : null,
      },
    })
    responseCount++

    // Abandoned responses typically answer only a subset of questions.
    const questionsToAnswer =
      status === 'ABANDONED' ? pollQuestions.slice(0, Math.max(1, pollQuestions.length - 1)) : pollQuestions

    for (const pq of questionsToAnswer) {
      await db.pollAnswer.create({
        data: {
          pollResponseId: response.id,
          pollQuestionId: pq.id,
          revision: 1,
          valueJson: synthesizeValue(pq.question) as never,
          isCurrent: true,
          createdAt: faker.date.soon({ days: 1, refDate: startedAt }),
        },
      })
      answerCount++
    }
  }

  return { responseCount, answerCount }
}

export async function seedPolls(users: SeededUser[], campaigns: CampaignRow[], parties: PartyRow[]) {
  const questions = await db.question.findMany({ where: { status: 'ACTIVE' } })
  const byCode = (code: string) => questions.find((q) => q.code === code)!
  const voters = users.filter((u) => u.role === 'MEMBER')
  const activeCampaign = campaigns.find((c) => c.status === 'ACTIVE')!
  const secondActiveCampaign = campaigns.filter((c) => c.status === 'ACTIVE')[1] ?? activeCampaign

  let totalResponses = 0
  let totalAnswers = 0
  let pollCount = 0

  async function makePoll(opts: {
    ownerType: 'PLATFORM' | 'CAMPAIGN' | 'PARTY'
    ownerCampaignId?: string
    ownerPartyId?: string
    purpose: string
    slug?: string
    status: 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED'
    resultVisibility: 'LIVE' | 'ON_CLOSE' | 'MANUAL'
    allowRevision?: boolean
    allowPartialCompletion?: boolean
    identityDisclosure?: 'PUBLIC' | 'PRIVATE_TO_PLATFORM' | 'PSEUDONYMOUS'
    questionCodes: string[]
    createdAt: Date
    respondents: SeededUser[]
    completedRatio?: number
  }) {
    const poll = await db.poll.create({
      data: {
        ownerType: opts.ownerType,
        ownerCampaignId: opts.ownerCampaignId,
        ownerPartyId: opts.ownerPartyId,
        purpose: opts.purpose,
        slug: opts.slug,
        audience: 'PUBLIC',
        visibility: 'PUBLIC',
        identityDisclosure: opts.identityDisclosure ?? 'PRIVATE_TO_PLATFORM',
        startAt: opts.status === 'DRAFT' ? null : opts.createdAt,
        endAt: opts.status === 'CLOSED' || opts.status === 'ARCHIVED' ? faker.date.recent({ days: 5, refDate: SEED_NOW }) : null,
        allowPartialCompletion: opts.allowPartialCompletion ?? true,
        allowRevision: opts.allowRevision ?? false,
        resultVisibility: opts.resultVisibility,
        status: opts.status,
        createdAt: opts.createdAt,
      },
    })

    const pollQuestions: Array<{ id: string; question: QuestionRow }> = []
    for (let i = 0; i < opts.questionCodes.length; i++) {
      const question = byCode(opts.questionCodes[i]!)
      const pq = await db.pollQuestion.create({
        data: { pollId: poll.id, questionVersionId: question.id, order: i },
      })
      pollQuestions.push({ id: pq.id, question })
      await db.question.update({ where: { id: question.id }, data: { usageCount: { increment: 1 } } })
    }

    if (opts.status !== 'DRAFT') {
      const { responseCount, answerCount } = await seedResponses(poll, pollQuestions, opts.respondents, {
        completedRatio: opts.completedRatio,
      })
      totalResponses += responseCount
      totalAnswers += answerCount
    }

    pollCount++
    return { poll, pollQuestions }
  }

  // 1 — platform poll, live results, broad participation
  await makePoll({
    ownerType: 'PLATFORM',
    purpose: 'National priorities check-in',
    status: 'ACTIVE',
    resultVisibility: 'LIVE',
    questionCodes: ['min-wage-support', 'healthcare-reform-preference'],
    createdAt: daysAgo(10),
    respondents: pickN(voters, 9),
  })

  // 2 — campaign poll with revision demo
  const { poll: revisablePoll, pollQuestions: revisableQs } = await makePoll({
    ownerType: 'CAMPAIGN',
    ownerCampaignId: activeCampaign.id,
    purpose: `${activeCampaign.publicName.split(' ')[0]}'s climate urgency pulse check`,
    status: 'ACTIVE',
    resultVisibility: 'LIVE',
    allowRevision: true,
    questionCodes: ['climate-urgency'],
    createdAt: daysAgo(4),
    respondents: pickN(voters, 4),
  })

  // Revision example: one respondent answers, then changes their mind.
  const revisionRespondent = voters[voters.length - 1]!
  const revisionResponse = await db.pollResponse.upsert({
    where: { pollId_respondentId: { pollId: revisablePoll.id, respondentId: revisionRespondent.id } },
    update: {},
    create: {
      pollId: revisablePoll.id,
      respondentId: revisionRespondent.id,
      status: 'COMPLETED',
      startedAt: daysAgo(2),
      completedAt: daysAgo(1),
    },
  })
  const revisableQuestion = revisableQs[0]!
  const firstAnswer = await db.pollAnswer.create({
    data: {
      pollResponseId: revisionResponse.id,
      pollQuestionId: revisableQuestion.id,
      revision: 1,
      valueJson: { value: 2 } as never,
      isCurrent: false,
      createdAt: daysAgo(2),
    },
  })
  await db.pollAnswer.create({
    data: {
      pollResponseId: revisionResponse.id,
      pollQuestionId: revisableQuestion.id,
      revision: 2,
      valueJson: { value: 5 } as never,
      supersedesId: firstAnswer.id,
      isCurrent: true,
      createdAt: daysAgo(1),
    },
  })
  totalResponses += 1
  totalAnswers += 2

  // 3 — closed platform poll, results visible only after close, dense response set
  await makePoll({
    ownerType: 'PLATFORM',
    purpose: 'Education & technology policy survey',
    status: 'CLOSED',
    resultVisibility: 'ON_CLOSE',
    questionCodes: ['student-debt-policy', 'data-privacy-priority', 'ai-regulation-approach'],
    createdAt: daysAgo(35),
    respondents: pickN(voters, 10),
  })

  // 4 — party poll
  if (parties[0]) {
    await makePoll({
      ownerType: 'PARTY',
      ownerPartyId: parties[0].id,
      purpose: `${parties[0].name} platform priorities`,
      status: 'ACTIVE',
      resultVisibility: 'LIVE',
      questionCodes: ['trade-policy-priorities'],
      createdAt: daysAgo(7),
      respondents: pickN(voters, 5),
    })
  }

  // 5 — draft, never published, zero responses (honest empty state)
  await makePoll({
    ownerType: 'PLATFORM',
    purpose: 'Draft: immigration processing capacity',
    status: 'DRAFT',
    resultVisibility: 'ON_CLOSE',
    questionCodes: ['years-in-public-service'],
    createdAt: daysAgo(1),
    respondents: [],
  })

  // 6 — archived, old, historical backlog
  await makePoll({
    ownerType: 'PLATFORM',
    purpose: 'Six-month retrospective: economic outlook',
    status: 'ARCHIVED',
    resultVisibility: 'ON_CLOSE',
    questionCodes: ['top-economic-concern', 'min-wage-support'],
    createdAt: daysAgo(180),
    respondents: pickN(voters, 8),
    completedRatio: 0.9,
  })

  // 7 — campaign poll requiring full completion (no partial allowed)
  await makePoll({
    ownerType: 'CAMPAIGN',
    ownerCampaignId: secondActiveCampaign.id,
    purpose: `${secondActiveCampaign.publicName.split(' ')[0]}'s education policy questionnaire`,
    status: 'ACTIVE',
    resultVisibility: 'MANUAL',
    allowPartialCompletion: false,
    questionCodes: ['student-debt-policy', 'healthcare-personal-story'],
    createdAt: daysAgo(6),
    respondents: pickN(voters, 5),
    completedRatio: 1,
  })

  // 8 — standard political-direction poll (slug stable across reseeds).
  // Offered to every new member during campaign launch; PUBLIC disclosure
  // so answers feature on candidate headquarters. All campaign owners
  // complete it so HQ "Political direction" isn't an empty state in seed.
  const campaignOwners = users.filter((u) => campaigns.some((c) => c.ownerId === u.id))
  await makePoll({
    ownerType: 'PLATFORM',
    slug: 'political-direction',
    purpose: 'Political direction',
    status: 'ACTIVE',
    resultVisibility: 'LIVE',
    identityDisclosure: 'PUBLIC',
    allowPartialCompletion: false,
    questionCodes: ['political-spectrum', 'economic-role-of-government', 'social-change-pace'],
    createdAt: daysAgo(30),
    respondents: campaignOwners,
    completedRatio: 1,
  })

  console.log(`  ✓ ${pollCount} polls, ${totalResponses} responses, ${totalAnswers} answers`)
}
