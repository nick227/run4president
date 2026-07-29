import { db } from '../../src/client'
import type { SeededUser } from './users'
import { daysAgo, faker, pickN } from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>
type PostRow = Awaited<ReturnType<typeof db.post.findFirstOrThrow>>

const TYPES = [
  'NEW_FOLLOW',
  'NEW_COMMENT',
  'NEW_RESPONSE',
  'VOTE_RECEIVED',
  'POLL_INVITE',
  'DEBATE_CHALLENGE',
  'PARTY_UPDATE',
  'MESSAGE_RECEIVED',
  'SYSTEM',
] as const

const TITLES: Record<(typeof TYPES)[number], string> = {
  NEW_FOLLOW: 'New follower',
  NEW_COMMENT: 'New comment',
  NEW_RESPONSE: 'New response',
  VOTE_RECEIVED: 'You received a vote',
  POLL_INVITE: 'Poll invitation',
  DEBATE_CHALLENGE: 'Debate challenge',
  PARTY_UPDATE: 'Party update',
  MESSAGE_RECEIVED: 'New message',
  SYSTEM: 'System notice',
}

export async function seedNotifications(users: SeededUser[], campaigns: CampaignRow[], posts: PostRow[]) {
  const voters = users.filter((u) => u.role === 'MEMBER')
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')
  let count = 0

  for (const user of pickN(voters, 14)) {
    const notifCount = faker.number.int({ min: 1, max: 3 })
    for (let i = 0; i < notifCount; i++) {
      const type = faker.helpers.arrayElement(TYPES)
      const actor = faker.helpers.arrayElement(voters.filter((v) => v.id !== user.id))
      const subjectCampaign = faker.helpers.arrayElement(activeCampaigns)
      const subjectPost = posts.length ? faker.helpers.arrayElement(posts) : null

      const [subjectType, subjectId] =
        type === 'NEW_COMMENT' || type === 'NEW_RESPONSE'
          ? subjectPost
            ? ['POST', subjectPost.id]
            : ['CAMPAIGN', subjectCampaign.id]
          : type === 'DEBATE_CHALLENGE'
            ? ['DebateChallenge', `seed-challenge-${user.id}-${i}`]
            : ['CAMPAIGN', subjectCampaign.id]

      const href =
        type === 'DEBATE_CHALLENGE'
          ? `/challenges/${subjectId}`
          : subjectType === 'POST'
            ? `/posts/${subjectId}`
            : `/campaigns/${subjectId}`

      await db.notification.create({
        data: {
          userId: user.id,
          type,
          dedupeKey: `seed:${user.id}:${type}:${i}`,
          title: TITLES[type],
          body: actor ? `From ${actor.email}` : 'Platform notice',
          href,
          actorDisplayName: type === 'SYSTEM' ? null : actor.email,
          actorId: type === 'SYSTEM' ? null : actor.id,
          subjectType,
          subjectId,
          isRead: faker.datatype.boolean({ probability: 0.55 }),
          createdAt: daysAgo(faker.number.int({ min: 0, max: 21 })),
        },
      })
      count++
    }
  }

  console.log(`  ✓ ${count} notifications`)
}
