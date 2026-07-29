import { db } from '../../src/client'
import type { SeededUser } from './users'
import { SEED_NOW, daysAgo, faker, pickN } from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>
type PostRow = Awaited<ReturnType<typeof db.post.findFirstOrThrow>>
type PartyRow = Awaited<ReturnType<typeof db.party.findFirstOrThrow>>

const REACTION_KINDS = ['like', 'support', 'fire'] as const

export async function seedComments(posts: PostRow[], campaigns: CampaignRow[], users: SeededUser[]) {
  const voters = users.filter((u) => u.role === 'MEMBER')
  let commentCount = 0

  const subjects: Array<{ type: 'POST' | 'CAMPAIGN'; id: string }> = [
    ...pickN(posts, Math.min(15, posts.length)).map((p) => ({ type: 'POST' as const, id: p.id })),
    ...pickN(
      campaigns.filter((c) => c.status === 'ACTIVE'),
      6,
    ).map((c) => ({ type: 'CAMPAIGN' as const, id: c.id })),
  ]

  for (const subject of subjects) {
    const commenters = pickN(voters, faker.number.int({ min: 1, max: 4 }))
    let lastCommentId: string | null = null
    for (const commenter of commenters) {
      const parentId: string | null =
        lastCommentId && faker.datatype.boolean({ probability: 0.3 }) ? lastCommentId : null
      const comment: { id: string } = await db.comment.create({
        data: {
          subjectType: subject.type,
          subjectId: subject.id,
          authorId: commenter.id,
          parentId,
          body: faker.lorem.sentence(),
          status: 'VISIBLE',
          createdAt: faker.date.recent({ days: 30, refDate: SEED_NOW }),
        },
        // Comment is self-referential (parent/replies) — narrowing the
        // returned shape avoids a TS circular-inference error on the
        // recursive generated type; we only need the id to chain replies.
        select: { id: true },
      })
      commentCount++
      lastCommentId = comment.id
    }
  }

  console.log(`  ✓ ${commentCount} comments`)
}

export async function seedReactionsAndFollows(
  posts: PostRow[],
  campaigns: CampaignRow[],
  parties: PartyRow[],
  users: SeededUser[],
) {
  const voters = users.filter((u) => u.role === 'MEMBER')
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')

  let reactionCount = 0
  const seenReactions = new Set<string>()
  const reactionSubjects: Array<{ type: string; id: string }> = [
    ...pickN(posts, Math.min(20, posts.length)).map((p) => ({ type: 'POST', id: p.id })),
    ...pickN(activeCampaigns, 8).map((c) => ({ type: 'CAMPAIGN', id: c.id })),
  ]
  for (const subject of reactionSubjects) {
    const reactors = pickN(voters, faker.number.int({ min: 1, max: 5 }))
    for (const reactor of reactors) {
      const kind = faker.helpers.arrayElement(REACTION_KINDS)
      const key = `${subject.type}:${subject.id}:${reactor.id}:${kind}`
      if (seenReactions.has(key)) continue
      seenReactions.add(key)
      await db.response.create({
        data: { subjectType: subject.type, subjectId: subject.id, authorId: reactor.id, kind, createdAt: daysAgo(faker.number.int({ min: 0, max: 30 })) },
      })
      reactionCount++
    }
  }

  let followCount = 0
  const seenFollows = new Set<string>()
  const topicRows = await db.topic.findMany()
  for (const voter of voters) {
    const targets: Array<{ targetType: 'CAMPAIGN' | 'PARTY' | 'TOPIC'; targetId: string }> = [
      ...pickN(activeCampaigns, faker.number.int({ min: 0, max: 3 })).map((c) => ({
        targetType: 'CAMPAIGN' as const,
        targetId: c.id,
      })),
      ...pickN(parties, faker.number.int({ min: 0, max: 1 })).map((p) => ({
        targetType: 'PARTY' as const,
        targetId: p.id,
      })),
      ...pickN(topicRows, faker.number.int({ min: 0, max: 2 })).map((t) => ({
        targetType: 'TOPIC' as const,
        targetId: t.id,
      })),
    ]
    for (const target of targets) {
      const key = `${voter.id}:${target.targetType}:${target.targetId}`
      if (seenFollows.has(key)) continue
      seenFollows.add(key)
      await db.follow.create({
        data: { followerId: voter.id, targetType: target.targetType, targetId: target.targetId, createdAt: daysAgo(faker.number.int({ min: 0, max: 60 })) },
      })
      followCount++
    }
  }

  console.log(`  ✓ ${reactionCount} reactions, ${followCount} follows`)
}

export async function seedEndorsements(campaigns: CampaignRow[], parties: PartyRow[], users: SeededUser[]) {
  const voters = users.filter((u) => u.role === 'MEMBER')
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')

  const organization = await db.organization.create({
    data: { name: 'National Civic Trust', handle: 'national-civic-trust', isApproved: true },
  })

  let endorsementCount = 0

  // User endorsements
  for (const campaign of pickN(activeCampaigns, 6)) {
    const endorser = faker.helpers.arrayElement(voters.filter((v) => v.id !== campaign.ownerId))
    await db.endorsement.create({
      data: {
        endorserType: 'USER',
        endorserUserId: endorser.id,
        campaignId: campaign.id,
        statement: faker.lorem.sentence(),
        visibility: 'PUBLIC',
        createdAt: daysAgo(faker.number.int({ min: 1, max: 90 })),
      },
    })
    endorsementCount++
  }

  // Party cross-endorsements (party endorses a candidate outside its own membership)
  for (const party of parties) {
    const candidate = activeCampaigns.find((c) => c.currentPartyId !== party.id)
    if (!candidate) continue
    await db.endorsement.create({
      data: {
        endorserType: 'PARTY',
        endorserPartyId: party.id,
        campaignId: candidate.id,
        statement: `${party.name} endorses ${candidate.publicName} on shared priorities this cycle.`,
        visibility: 'PUBLIC',
        createdAt: daysAgo(faker.number.int({ min: 5, max: 60 })),
      },
    })
    endorsementCount++
  }

  // Organization endorsement
  if (activeCampaigns[0]) {
    await db.endorsement.create({
      data: {
        endorserType: 'ORGANIZATION',
        endorserOrganizationId: organization.id,
        campaignId: activeCampaigns[0].id,
        statement: 'Recognized for consistent transparency in campaign reporting.',
        visibility: 'PUBLIC',
        createdAt: daysAgo(20),
      },
    })
    endorsementCount++
  }

  // One revoked endorsement — historical record stays, per
  // 05_DOMAIN_MODEL.md "Deletion and historical integrity".
  if (activeCampaigns[1]) {
    await db.endorsement.create({
      data: {
        endorserType: 'USER',
        endorserUserId: faker.helpers.arrayElement(voters).id,
        campaignId: activeCampaigns[1].id,
        statement: 'Withdrawing my earlier support after reviewing the voting record.',
        visibility: 'PUBLIC',
        createdAt: daysAgo(70),
        revokedAt: daysAgo(15),
      },
    })
    endorsementCount++
  }

  console.log(`  ✓ ${endorsementCount} endorsements, 1 organization`)
}
