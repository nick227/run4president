import { db } from '../../src/client'
import type { SeededUser } from './users'
import { DEBATE_TOPICS, daysAgo, faker, pickN } from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>

async function postMessage(channelId: string, senderId: string, body: string, createdAt: Date) {
  const channel = await db.messageChannel.update({
    where: { id: channelId },
    data: { nextSequence: { increment: 1 } },
  })
  const sequence = channel.nextSequence - BigInt(1)
  return db.message.create({
    data: { channelId, senderId, sequence, body, status: 'SENT', createdAt },
  })
}

export async function seedDebates(campaigns: CampaignRow[]) {
  const active = campaigns.filter((c) => c.status === 'ACTIVE')
  const topics = await db.topic.findMany()

  let challengeCount = 0
  let debateCount = 0
  let messageCount = 0

  // 1 — sent, awaiting response
  const [a, b, c, d, e] = active
  if (a && b) {
    await db.debateChallenge.create({
      data: {
        initiatorCampaignId: a.id,
        topicId: faker.helpers.arrayElement(topics).id,
        format: 'ONE_ON_ONE',
        proposedAt: daysAgo(-3),
        expiresAt: daysAgo(-10),
        status: 'SENT',
        invitees: { create: { campaignId: b.id, status: 'INVITED' } },
      },
    })
    challengeCount++
  }

  // 2 — declined
  if (c && d) {
    await db.debateChallenge.create({
      data: {
        initiatorCampaignId: c.id,
        topicId: faker.helpers.arrayElement(topics).id,
        format: 'ONE_ON_ONE',
        status: 'DECLINED',
        invitees: { create: { campaignId: d.id, status: 'DECLINED' } },
      },
    })
    challengeCount++
  }

  // 3 — group challenge, mixed invitee responses
  if (a && c && d && e) {
    await db.debateChallenge.create({
      data: {
        initiatorCampaignId: a.id,
        topicId: faker.helpers.arrayElement(topics).id,
        format: 'GROUP',
        status: 'SENT',
        invitees: {
          create: [
            { campaignId: c.id, status: 'ACCEPTED' },
            { campaignId: d.id, status: 'DECLINED' },
            { campaignId: e.id, status: 'INVITED' },
          ],
        },
      },
    })
    challengeCount++
  }

  // 4 — accepted, converted, scheduled (upcoming)
  if (a && b) {
    const acceptedChallenge = await db.debateChallenge.create({
      data: {
        initiatorCampaignId: a.id,
        topicId: faker.helpers.arrayElement(topics).id,
        format: 'ONE_ON_ONE',
        status: 'CONVERTED',
        invitees: { create: { campaignId: b.id, status: 'ACCEPTED' } },
      },
    })
    challengeCount++

    const upcomingChannel = await db.messageChannel.create({ data: { type: 'DEBATE' } })
    const upcomingDebate = await db.debate.create({
      data: {
        challengeId: acceptedChallenge.id,
        topicId: faker.helpers.arrayElement(topics).id,
        title: faker.helpers.arrayElement(DEBATE_TOPICS),
        description: faker.lorem.sentence(),
        durationMinutes: 60,
        format: 'ONE_ON_ONE',
        startAt: daysAgo(-5),
        lockAt: daysAgo(-5),
        status: 'SCHEDULED',
        channelId: upcomingChannel.id,
        rulesJson: { rounds: 3, minutesPerTurn: 2 },
        participants: {
          create: [
            { campaignId: a.id, status: 'CONFIRMED', joinedAt: daysAgo(2) },
            { campaignId: b.id, status: 'CONFIRMED', joinedAt: daysAgo(1) },
          ],
        },
      },
    })
    debateCount++
    void upcomingDebate
  }

  // 5 — archived, completed, with a full transcript + an audience poll
  if (c && e) {
    const archivedChannel = await db.messageChannel.create({ data: { type: 'DEBATE' } })
    const archivedDebate = await db.debate.create({
      data: {
        topicId: faker.helpers.arrayElement(topics).id,
        title: faker.helpers.arrayElement(DEBATE_TOPICS),
        description: faker.lorem.sentence(),
        durationMinutes: 45,
        format: 'ONE_ON_ONE',
        startAt: daysAgo(45),
        lockAt: daysAgo(45),
        status: 'ARCHIVED',
        channelId: archivedChannel.id,
        participants: {
          create: [
            { campaignId: c.id, status: 'CONFIRMED', joinedAt: daysAgo(46) },
            { campaignId: e.id, status: 'CONFIRMED', joinedAt: daysAgo(46) },
          ],
        },
      },
    })
    debateCount++

    const subject = faker.helpers.arrayElement(DEBATE_TOPICS)
    const exchanges = [
      [c.ownerId, `Thanks for joining me tonight to discuss ${subject.toLowerCase()}.`],
      [e.ownerId, 'Glad to be here — this matters to a lot of families in our district.'],
      [c.ownerId, faker.lorem.sentences(2)],
      [e.ownerId, faker.lorem.sentences(2)],
      [c.ownerId, faker.lorem.sentences(2)],
      [e.ownerId, faker.lorem.sentences(2)],
      [c.ownerId, 'I think we agree more than people expect on the fundamentals here.'],
      [e.ownerId, 'Fair points on both sides tonight. Thanks everyone for tuning in.'],
    ] as const

    let t = daysAgo(45)
    for (const [senderId, body] of exchanges) {
      t = new Date(t.getTime() + 90_000)
      await postMessage(archivedChannel.id, senderId, body, t)
      messageCount++
    }

    // Debate-audience poll — a Poll record, not a CandidateVote, per
    // 06_VOTING_POLLING_AND_ELECTIONS.md "Debate audience voting".
    const audienceQuestion = await db.question.findFirst({ where: { code: 'min-wage-support' } })
    if (audienceQuestion) {
      const audiencePoll = await db.poll.create({
        data: {
          ownerType: 'PLATFORM',
          debateId: archivedDebate.id,
          purpose: 'Who made the stronger case tonight?',
          audience: 'PUBLIC',
          visibility: 'PUBLIC',
          identityDisclosure: 'PRIVATE_TO_PLATFORM',
          status: 'CLOSED',
          resultVisibility: 'ON_CLOSE',
          startAt: daysAgo(45),
          endAt: daysAgo(44),
        },
      })
      await db.pollQuestion.create({
        data: { pollId: audiencePoll.id, questionVersionId: audienceQuestion.id, order: 0 },
      })
    }
  }

  console.log(`  ✓ ${challengeCount} debate challenges, ${debateCount} debates, ${messageCount} transcript messages`)
}
