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
          : ['CAMPAIGN', subjectCampaign.id]

      await db.notification.create({
        data: {
          userId: user.id,
          type,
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
