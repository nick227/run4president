import { describe, expect, it } from 'vitest'
import { db } from '@project/db'
import { asAuth, buildTestApp, testOtherUserId, testUserId } from '../helpers'
import { RiverWorker } from '../../workers/RiverWorker'

const app = buildTestApp()
const worker = new RiverWorker()

// Valid 1x1 transparent PNG. Small enough for fast integration tests while
// still exercising signature validation and byte-for-byte persistence.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

async function issueImage(ownerId = testUserId, filename = 'campaign.png') {
  const issued = await app.inject({
    method: 'POST',
    url: '/media/uploads',
    headers: asAuth(ownerId),
    payload: { kind: 'IMAGE', filename, contentType: 'image/png' },
  })
  expect(issued.statusCode, issued.body).toBe(201)
  return issued.json().data.mediaId as string
}

async function uploadAndComplete(mediaId: string, ownerId = testUserId) {
  const uploaded = await app.inject({
    method: 'PUT',
    url: `/media/${mediaId}/content`,
    headers: asAuth(ownerId),
    payload: { contentBase64: PNG_BASE64, contentType: 'image/png' },
  })
  expect(uploaded.statusCode, uploaded.body).toBe(200)
  expect(uploaded.json().data.status).toBe('UPLOADING')

  const completed = await app.inject({
    method: 'POST',
    url: `/media/${mediaId}/complete`,
    headers: asAuth(ownerId),
    payload: { width: 1, height: 1 },
  })
  expect(completed.statusCode, completed.body).toBe(200)
  expect(completed.json().data).toEqual(
    expect.objectContaining({
      id: mediaId,
      status: 'READY',
      contentType: 'image/png',
      width: 1,
      height: 1,
      url: `/media/${mediaId}/content`,
    }),
  )
  return completed.json().data
}

describe('durable media posts (real database)', () => {
  it('uploads durable bytes, projects image posts, replaces/removes assets, and rebuilds the final snapshot', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'media-owner',
        publicName: 'Media Owner',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })

    const firstMediaId = await issueImage()
    const forbiddenUpload = await app.inject({
      method: 'PUT',
      url: `/media/${firstMediaId}/content`,
      headers: asAuth(testOtherUserId),
      payload: { contentBase64: PNG_BASE64, contentType: 'image/png' },
    })
    expect(forbiddenUpload.statusCode).toBe(403)
    await uploadAndComplete(firstMediaId)

    const publicContent = await app.inject({
      method: 'GET',
      url: `/media/${firstMediaId}/content`,
    })
    expect(publicContent.statusCode, publicContent.body).toBe(200)
    expect(publicContent.headers['content-type']).toContain('image/png')
    expect(publicContent.rawPayload.equals(Buffer.from(PNG_BASE64, 'base64'))).toBe(true)

    const created = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        body: 'A durable image from the campaign trail',
        format: 'SHORT',
        visibility: 'PUBLIC',
        mediaIds: [firstMediaId],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    const post = created.json().data
    await worker.drain()

    const projected = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${post.id}` },
    })
    expect(projected.renderKind).toBe('post_short')
    expect(projected.renderPayloadJson).toEqual(
      expect.objectContaining({
        mediaUrl: `/media/${firstMediaId}/content`,
        mediaThumbnailUrl: `/media/${firstMediaId}/content`,
        mediaKind: 'image',
      }),
    )

    const secondMediaId = await issueImage(testUserId, 'replacement.png')
    await uploadAndComplete(secondMediaId)
    const replaced = await app.inject({
      method: 'PATCH',
      url: `/posts/${post.id}`,
      headers: asAuth(testUserId),
      payload: {
        version: 1,
        mediaIds: [secondMediaId],
      },
    })
    expect(replaced.statusCode, replaced.body).toBe(200)
    expect(replaced.json().data.version).toBe(2)
    await worker.drain()
    const afterReplace = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${post.id}` },
    })
    expect((afterReplace.renderPayloadJson as any).mediaUrl).toBe(
      `/media/${secondMediaId}/content`,
    )

    // The replaced asset is no longer attached, so removing it does not
    // mutate the post. Removing the active asset increments the post and
    // emits a media-aware tombstone refresh.
    const removeOld = await app.inject({
      method: 'DELETE',
      url: `/media/${firstMediaId}`,
      headers: asAuth(testUserId),
    })
    expect(removeOld.statusCode, removeOld.body).toBe(200)
    expect((await db.post.findUniqueOrThrow({ where: { id: post.id } })).version).toBe(2)

    const removeActive = await app.inject({
      method: 'DELETE',
      url: `/media/${secondMediaId}`,
      headers: asAuth(testUserId),
    })
    expect(removeActive.statusCode, removeActive.body).toBe(200)
    expect((await db.post.findUniqueOrThrow({ where: { id: post.id } })).version).toBe(3)
    expect((await app.inject({ method: 'GET', url: `/media/${secondMediaId}/content` })).statusCode).toBe(404)

    await worker.drain()
    const afterRemoval = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${post.id}` },
    })
    expect(afterRemoval.sourceEntityVersion).toBe(3)
    expect((afterRemoval.renderPayloadJson as any).mediaUrl).toBeNull()
    expect((afterRemoval.renderPayloadJson as any).mediaThumbnailUrl).toBeNull()

    await db.riverItem.delete({ where: { id: afterRemoval.id } })
    await worker.rebuildPosts([post.id])
    const rebuilt = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${post.id}` },
    })
    expect(rebuilt.sourceEntityVersion).toBe(3)
    expect((rebuilt.renderPayloadJson as any).mediaUrl).toBeNull()
  })

  it('marks invalid uploads failed, permits a corrected retry, and rejects unready or mismatched attachments', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'media-validation',
        publicName: 'Media Validation',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const mediaId = await issueImage()

    const spoofed = await app.inject({
      method: 'PUT',
      url: `/media/${mediaId}/content`,
      headers: asAuth(testUserId),
      payload: {
        contentBase64: Buffer.from('not a png').toString('base64'),
        contentType: 'image/png',
      },
    })
    expect(spoofed.statusCode).toBe(400)
    const failed = await db.media.findUniqueOrThrow({ where: { id: mediaId } })
    expect(failed.status).toBe('FAILED')
    expect(failed.failureReason).toContain('do not match')

    await uploadAndComplete(mediaId)

    const unreadyId = await issueImage(testUserId, 'not-uploaded.png')
    const unreadyPost = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        body: 'Should not publish',
        format: 'SHORT',
        mediaIds: [unreadyId],
      },
    })
    expect(unreadyPost.statusCode).toBe(400)

    const mismatchedPost = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        body: 'Wrong media kind',
        format: 'STORY',
        title: 'Wrong media kind',
        categoryTopicId: 'missing-category',
        thumbnailMediaId: mediaId,
        mediaIds: [mediaId],
      },
    })
    expect(mismatchedPost.statusCode).toBe(400)

    const badDeclaredType = await app.inject({
      method: 'POST',
      url: '/media/uploads',
      headers: asAuth(testUserId),
      payload: { kind: 'IMAGE', filename: 'malware.exe', contentType: 'application/octet-stream' },
    })
    expect(badDeclaredType.statusCode).toBe(400)
  })

  it('persists captured WebM video metadata and projects a playable durable URL', async () => {
    const campaign = await db.campaign.create({
      data: {
        ownerId: testUserId,
        handle: 'video-owner',
        publicName: 'Video Owner',
        status: 'ACTIVE',
        launchedAt: new Date(),
      },
    })
    const issued = await app.inject({
      method: 'POST',
      url: '/media/uploads',
      headers: asAuth(testUserId),
      payload: { kind: 'VIDEO', filename: 'capture.webm', contentType: 'video/webm;codecs=vp9,opus' },
    })
    expect(issued.statusCode, issued.body).toBe(201)
    const mediaId = issued.json().data.mediaId
    const webmFixture = Buffer.concat([
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
      Buffer.from('durable-webm-test-payload'),
    ])
    const uploaded = await app.inject({
      method: 'PUT',
      url: `/media/${mediaId}/content`,
      headers: asAuth(testUserId),
      payload: {
        contentBase64: webmFixture.toString('base64'),
        contentType: 'video/webm;codecs=vp9,opus',
      },
    })
    expect(uploaded.statusCode, uploaded.body).toBe(200)
    const completed = await app.inject({
      method: 'POST',
      url: `/media/${mediaId}/complete`,
      headers: asAuth(testUserId),
      payload: { durationSeconds: 12 },
    })
    expect(completed.statusCode, completed.body).toBe(200)
    expect(completed.json().data.durationSeconds).toBe(12)

    const created = await app.inject({
      method: 'POST',
      url: '/posts',
      headers: asAuth(testUserId),
      payload: {
        campaignId: campaign.id,
        body: 'A captured campaign video',
        format: 'SHORT',
        mediaIds: [mediaId],
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    await worker.drain()

    const item = await db.riverItem.findUniqueOrThrow({
      where: { dedupeKey: `post:${created.json().data.id}` },
    })
    expect(item.renderKind).toBe('post_short')
    expect(item.renderPayloadJson).toEqual(
      expect.objectContaining({
        mediaUrl: `/media/${mediaId}/content`,
        mediaKind: 'video',
      }),
    )
    const content = await app.inject({ method: 'GET', url: `/media/${mediaId}/content` })
    expect(content.statusCode, content.body).toBe(200)
    expect(content.rawPayload.equals(webmFixture)).toBe(true)
  })
})
