import { db } from '../../src/client'
import {
  POST_MEDIA_BY_WEIGHT,
  SEED_NOW,
  STORY_SEEDS,
  daysAgo,
  faker,
  placeholderBanner,
  placeholderPortrait,
} from './data'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>

export async function seedPostsAndMedia(campaigns: CampaignRow[]) {
  const active = campaigns.filter((c) => c.status === 'ACTIVE')
  const topics = await db.topic.findMany()
  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic]))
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

  // One deterministic long-form story in every protected blog category.
  // The announcement is platform-authored; all other stories rotate across
  // active campaigns. Every story has an explicit thumbnail and civic tags.
  const admin = await db.user.findFirstOrThrow({ where: { role: 'ADMIN' } })
  for (const [index, story] of STORY_SEEDS.entries()) {
    const category = topicBySlug.get(story.categorySlug)
    if (!category) throw new Error(`Missing seeded story category: ${story.categorySlug}`)
    const tags = story.tagSlugs.map((slug) => {
      const topic = topicBySlug.get(slug)
      if (!topic) throw new Error(`Missing seeded story tag: ${slug}`)
      return topic
    })
    const isAnnouncement = story.categorySlug === 'blog-announcements'
    const campaign = active[index % active.length]
    if (!isAnnouncement && !campaign) throw new Error('At least one active campaign is required to seed stories')
    const ownerId = isAnnouncement ? admin.id : campaign!.ownerId
    const thumbnail = await db.media.create({
      data: {
        ownerId,
        kind: 'IMAGE',
        status: 'READY',
        url: placeholderBanner(`story-${story.categorySlug}`),
        thumbnailUrl: placeholderBanner(`story-${story.categorySlug}`),
        width: 1200,
        height: 675,
        moderationState: 'CLEAN',
      },
    })
    mediaCount++
    const post = await db.post.create({
      data: {
        authorType: isAnnouncement ? 'SYSTEM' : 'CAMPAIGN',
        campaignId: isAnnouncement ? null : campaign!.id,
        format: 'STORY',
        title: story.title,
        body: story.body,
        thumbnailMediaId: thumbnail.id,
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
        createdAt: daysAgo(index),
        postMedia: { create: [{ mediaId: thumbnail.id, order: 0 }] },
        postTopics: {
          create: [
            { topicId: category.id },
            ...tags.map((topic) => ({ topicId: topic.id })),
          ],
        },
      },
    })
    posts.push(post)
  }

  // Campaign-authored posts
  for (const campaign of active) {
    const postCount = faker.number.int({ min: 2, max: 4 })
    for (let i = 0; i < postCount; i++) {
      const mediaKind = faker.helpers.arrayElement(POST_MEDIA_BY_WEIGHT)
      const createdAt = faker.date.recent({ days: 60, refDate: SEED_NOW })
      const body = faker.lorem.paragraph()

      const post = await db.post.create({
        data: {
          authorType: 'CAMPAIGN',
          campaignId: campaign.id,
          body,
          format: 'SHORT',
          visibility: 'PUBLIC',
          moderationState: 'CLEAN',
          createdAt,
        },
      })
      posts.push(post)

      if (mediaKind === 'IMAGE' || mediaKind === 'VIDEO') {
        const media = await db.media.create({
          data: {
            ownerId: campaign.ownerId,
            kind: mediaKind,
            status: 'READY',
            url: mediaKind === 'IMAGE' ? placeholderBanner(`${campaign.handle}-${i}`) : null,
            thumbnailUrl: placeholderBanner(`${campaign.handle}-${i}`),
            durationSeconds: mediaKind === 'VIDEO' ? faker.number.int({ min: 10, max: 30 }) : null,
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
        format: 'SHORT',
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
        format: 'SHORT',
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
        createdAt: daysAgo(faker.number.int({ min: 0, max: 5 })),
      },
    })
    posts.push(post)
  }

  console.log(`  ✓ ${posts.length} posts (${STORY_SEEDS.length} stories), ${mediaCount} media`)
  return posts
}
