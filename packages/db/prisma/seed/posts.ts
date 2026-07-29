import { db } from '../../src/client'
import { POST_KINDS_BY_WEIGHT, SEED_NOW, daysAgo, faker, placeholderBanner, placeholderPortrait } from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>

export async function seedPostsAndMedia(campaigns: CampaignRow[]) {
  const active = campaigns.filter((c) => c.status === 'ACTIVE')
  const topics = await db.topic.findMany()
  const posts: Awaited<ReturnType<typeof db.post.create>>[] = []
  let mediaCount = 0

  // Portrait for every campaign that has a public profile worth showing —
  // active, suspended, and withdrawn all keep their public record per
  // 02_PRODUCT_REQUIREMENTS.md ("historical ... must not be silently rewritten").
  for (const campaign of campaigns.filter((c) => c.status !== 'DRAFT')) {
    const portrait = await db.media.create({
      data: {
        ownerId: campaign.ownerId,
        kind: 'IMAGE',
        status: 'READY',
        url: placeholderPortrait(campaign.handle),
        thumbnailUrl: placeholderPortrait(campaign.handle),
        width: 400,
        height: 400,
        moderationState: 'CLEAN',
      },
    })
    mediaCount++
    await db.campaign.update({ where: { id: campaign.id }, data: { portraitMediaId: portrait.id } })
  }

  // Campaign-authored posts
  for (const campaign of active) {
    const postCount = faker.number.int({ min: 2, max: 4 })
    for (let i = 0; i < postCount; i++) {
      const kind = faker.helpers.arrayElement(POST_KINDS_BY_WEIGHT)
      const createdAt = faker.date.recent({ days: 60, refDate: SEED_NOW })
      const body =
        kind === 'MILESTONE'
          ? `${campaign.publicName} crossed a new milestone in this campaign.`
          : faker.lorem.paragraph()

      const post = await db.post.create({
        data: {
          authorType: 'CAMPAIGN',
          campaignId: campaign.id,
          body,
          kind,
          visibility: 'PUBLIC',
          moderationState: 'CLEAN',
          createdAt,
        },
      })
      posts.push(post)

      if (kind === 'IMAGE' || kind === 'VIDEO') {
        const media = await db.media.create({
          data: {
            ownerId: campaign.ownerId,
            kind: kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
            status: 'READY',
            url: kind === 'IMAGE' ? placeholderBanner(`${campaign.handle}-${i}`) : null,
            thumbnailUrl: placeholderBanner(`${campaign.handle}-${i}`),
            durationSeconds: kind === 'VIDEO' ? faker.number.int({ min: 10, max: 30 }) : null,
            width: 1200,
            height: 675,
            moderationState: 'CLEAN',
          },
        })
        mediaCount++
        await db.postMedia.create({ data: { postId: post.id, mediaId: media.id, order: 0 } })
      }

      if (faker.datatype.boolean({ probability: 0.4 })) {
        await db.postTopic.create({ data: { postId: post.id, topicId: faker.helpers.arrayElement(topics).id } })
      }
    }
  }

  // System milestone posts — one per active campaign's launch.
  for (const campaign of active) {
    if (!campaign.launchedAt) continue
    const post = await db.post.create({
      data: {
        authorType: 'SYSTEM',
        campaignId: campaign.id,
        body: `${campaign.publicName} launched their campaign for President.`,
        kind: 'MILESTONE',
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
        createdAt: campaign.launchedAt,
      },
    })
    posts.push(post)
  }

  // A few general system posts (not tied to a single campaign).
  const systemPosts = [
    'A new poll is open: National priorities check-in. Make your voice heard.',
    'President of the Day rankings have been certified for yesterday.',
    'Question bank update: three new questions added to the Technology & Privacy topic.',
  ]
  for (const body of systemPosts) {
    const post = await db.post.create({
      data: {
        authorType: 'SYSTEM',
        body,
        kind: 'TEXT',
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
        createdAt: daysAgo(faker.number.int({ min: 0, max: 5 })),
      },
    })
    posts.push(post)
  }

  console.log(`  ✓ ${posts.length} posts, ${mediaCount} media`)
  return posts
}
