import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import {
  asAdmin,
  asAuth,
  buildTestApp,
  testAdminUserId,
  testUserId,
} from '../helpers'
import { RiverWorker } from '../../workers/RiverWorker'

const app = buildTestApp()
const worker = new RiverWorker()

async function seedCategories() {
  const group = await db.topic.create({
    data: { slug: 'blog-categories', name: 'Blog categories' },
  })
  const news = await db.topic.create({
    data: { slug: 'blog-news', name: 'News', parentId: group.id },
  })
  const announcements = await db.topic.create({
    data: { slug: 'blog-announcements', name: 'Announcements', parentId: group.id },
  })
  const tag = await db.topic.create({ data: { slug: 'economy', name: 'Economy' } })
  return { news, announcements, tag }
}

async function seedImage(ownerId: string, suffix: string) {
  return db.media.create({
    data: {
      ownerId,
      kind: 'IMAGE',
      status: 'READY',
      url: `/media/${suffix}/content`,
      thumbnailUrl: `/media/${suffix}/content`,
      moderationState: 'CLEAN',
    },
  })
}

async function seedVideo(ownerId: string, suffix: string) {
  return db.media.create({
    data: {
      ownerId,
      kind: 'VIDEO',
      status: 'READY',
      url: `/media/${suffix}/content`,
      moderationState: 'CLEAN',
    },
  })
}

describe('universal post formats (real database)', () => {
  it('publishes a categorized story through Post and projects one rich River summary', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'story-author',
        publicName: 'Story Author',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const { news, tag } = await seedCategories()
    const image = await seedImage(testUserId, 'story-thumbnail')

    const response = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        format: 'STORY',
        title: 'A complete policy story',
        body: 'The complete story body stays on the canonical post record.',
        mediaIds: [image.id],
        thumbnailMediaId: image.id,
        categoryTopicId: news.id,
        tagTopicIds: [tag.id],
      },
    })
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().data).toMatchObject({
      format: 'STORY',
      title: 'A complete policy story',
      thumbnailMediaId: image.id,
      category: { slug: 'blog-news' },
      tags: [{ slug: 'economy' }],
    })

    await worker.drain()
    const item = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${response.json().data.id}` },
    })
    expect(item.renderKind).toBe('post_story')
    expect(item.renderPayloadJson).toMatchObject({
      postFormat: 'STORY',
      title: 'A complete policy story',
      categoryName: 'News',
      thumbnailUrl: `/media/story-thumbnail/content`,
      tags: [{ slug: 'economy', name: 'Economy' }],
    })

    const directory = await app.inject({ method: 'GET', url: `/posts?format=STORY&categoryId=${news.id}` })
    expect(directory.statusCode, directory.body).toBe(200)
    expect(directory.json().data.map((post: any) => post.id)).toEqual([response.json().data.id])

    const comment = await app.inject({
      method: 'POST',
      url: '/comments',
      headers: asAuth(testUserId),
      payload: { subjectType: 'POST', subjectId: response.json().data.id, body: 'A substantive reply.' },
    })
    expect(comment.statusCode, comment.body).toBe(201)
    const reaction = await app.inject({
      method: 'POST',
      url: '/reactions',
      headers: asAuth(testUserId),
      payload: { subjectType: 'POST', subjectId: response.json().data.id, kind: 'INSIGHTFUL' },
    })
    expect(reaction.statusCode, reaction.body).toBe(201)
    const report = await app.inject({
      method: 'POST',
      url: '/reports',
      headers: asAuth(testUserId),
      payload: { subjectType: 'POST', subjectId: response.json().data.id, reasonCategory: 'OTHER' },
    })
    expect(report.statusCode, report.body).toBe(201)
    expect((await app.inject({
      method: 'GET',
      url: `/comments?subjectType=POST&subjectId=${response.json().data.id}`,
    })).json().data).toHaveLength(1)
    expect((await app.inject({
      method: 'GET',
      url: `/reactions?subjectType=POST&subjectId=${response.json().data.id}`,
    })).json().data).toHaveLength(1)
  })

  it('uses one uploaded video as the story media and thumbnail', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'video-story-author',
        publicName: 'Video Story Author',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const { news } = await seedCategories()
    const video = await seedVideo(testUserId, 'story-video')

    const response = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        format: 'STORY',
        title: 'One video story',
        body: 'A single uploaded video is enough.',
        mediaIds: [video.id],
        thumbnailMediaId: video.id,
        categoryTopicId: news.id,
      },
    })

    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().data).toMatchObject({
      format: 'STORY',
      mediaIds: [video.id],
      thumbnailMediaId: video.id,
    })
  })

  it('reserves Announcements and static pages for exact administrators and never projects pages', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'ordinary-author',
        publicName: 'Ordinary Author',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const { announcements } = await seedCategories()
    const userImage = await seedImage(testUserId, 'announcement-thumbnail')

    const forbiddenAnnouncement = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        format: 'STORY',
        title: 'Not an official announcement',
        body: 'Members cannot use this category.',
        mediaIds: [userImage.id],
        thumbnailMediaId: userImage.id,
        categoryTopicId: announcements.id,
      },
    })
    expect(forbiddenAnnouncement.statusCode).toBe(403)

    const forbiddenPage = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        format: 'PAGE',
        title: 'Member page',
        slug: 'member-page',
        body: 'Not allowed.',
      },
    })
    expect(forbiddenPage.statusCode).toBe(403)

    const page = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAdmin(),
      payload: {
        format: 'PAGE',
        title: 'Community rules',
        slug: 'community-rules',
        body: 'Be constructive and participate in good faith.',
      },
    })
    expect(page.statusCode, page.body).toBe(201)
    expect(page.json().data).toMatchObject({
      authorType: 'SYSTEM',
      format: 'PAGE',
      slug: 'community-rules',
    })
    expect(await db.media.count({ where: { ownerId: testAdminUserId } })).toBe(0)

    await worker.drain()
    expect(await db.riverItem.count({ where: { sourceEntityId: page.json().data.id } })).toBe(0)

    const publicPage = await app.inject({ method: 'GET', url: '/pages/community-rules' })
    expect(publicPage.statusCode, publicPage.body).toBe(200)
    expect(publicPage.json().data.title).toBe('Community rules')
    expect((await app.inject({ method: 'GET', url: `/posts/${page.json().data.id}` })).statusCode).toBe(404)
  })
})
