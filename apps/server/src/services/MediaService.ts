import { db } from '@project/db'
import { appendPostEvent, POST_INCLUDE } from './PostService'
import { DatabaseMediaStorage } from './MediaStorage'

const storage = new DatabaseMediaStorage()

const TYPE_POLICY: Record<string, { contentTypes: Set<string>; maxBytes: number }> = {
  IMAGE: {
    contentTypes: new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    maxBytes: 10 * 1024 * 1024,
  },
  VIDEO: {
    contentTypes: new Set(['video/webm', 'video/mp4', 'video/quicktime']),
    maxBytes: 25 * 1024 * 1024,
  },
  AUDIO: {
    contentTypes: new Set(['audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg']),
    maxBytes: 15 * 1024 * 1024,
  },
  FILE: {
    contentTypes: new Set([
      'application/pdf',
      'text/plain',
      'text/csv',
      'text/markdown',
      'application/json',
    ]),
    maxBytes: 10 * 1024 * 1024,
  },
}

function toMedia(media: any) {
  return {
    id: media.id,
    kind: media.kind,
    status: media.status,
    originalFilename: media.originalFilename,
    contentType: media.contentType,
    sizeBytes: media.sizeBytes,
    failureReason: media.failureReason,
    url: media.url,
    thumbnailUrl: media.thumbnailUrl,
    durationSeconds: media.durationSeconds,
    width: media.width,
    height: media.height,
    captionsUrl: media.captionsUrl,
    transcriptUrl: media.transcriptUrl,
    moderationState: media.moderationState,
    createdAt: media.createdAt,
  }
}

function decodeBase64(value: string) {
  const normalized = value.replace(/\s/g, '')
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error('Media content is not valid base64')
  }
  const content = Buffer.from(normalized, 'base64')
  if (!content.length) throw new Error('Media content is empty')
  return content
}

function matchesAscii(content: Buffer, offset: number, value: string) {
  return content.subarray(offset, offset + value.length).toString('ascii') === value
}

function assertContentSignature(kind: string, contentType: string, content: Buffer) {
  const valid =
    contentType === 'image/jpeg'
      ? content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
      : contentType === 'image/png'
        ? content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : contentType === 'image/gif'
          ? matchesAscii(content, 0, 'GIF8')
          : contentType === 'image/webp'
            ? matchesAscii(content, 0, 'RIFF') && matchesAscii(content, 8, 'WEBP')
            : contentType === 'video/webm' || contentType === 'audio/webm'
              ? content.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
              : contentType === 'video/mp4' || contentType === 'video/quicktime' || contentType === 'audio/mp4'
                ? matchesAscii(content, 4, 'ftyp')
                : contentType === 'audio/mpeg'
                  ? matchesAscii(content, 0, 'ID3') || (content[0] === 0xff && (content[1] ?? 0) >= 0xe0)
                  : contentType === 'audio/wav'
                    ? matchesAscii(content, 0, 'RIFF') && matchesAscii(content, 8, 'WAVE')
                    : contentType === 'audio/ogg'
                      ? matchesAscii(content, 0, 'OggS')
                      : contentType === 'application/pdf'
                        ? matchesAscii(content, 0, '%PDF')
                        : ['text/plain', 'text/csv', 'text/markdown', 'application/json'].includes(contentType)
                          ? !content.includes(0)
                          : false
  if (!valid) throw new Error(`Content bytes do not match ${kind} type ${contentType}`)
}

export class MediaService {
  async createUpload(
    ownerId: string,
    input: { kind: string; filename: string; contentType: string },
  ) {
    const kind = input.kind.toUpperCase()
    const contentType = (input.contentType.toLowerCase().split(';', 1)[0] ?? '').trim()
    const policy = TYPE_POLICY[kind]
    if (!policy || !policy.contentTypes.has(contentType)) {
      throw { statusCode: 400, message: `Content type ${contentType} is not allowed for ${kind}` }
    }
    const filename = input.filename.trim()
    if (!filename || filename.length > 255 || /[\u0000-\u001f]/.test(filename)) {
      throw { statusCode: 400, message: 'Invalid filename' }
    }

    const media = await db.media.create({
      data: {
        ownerId,
        kind: kind as any,
        status: 'UPLOADING',
        originalFilename: filename,
        contentType,
      },
    })
    return {
      mediaId: media.id,
      uploadUrl: `/media/${media.id}/content`,
      method: 'PUT' as const,
      headers: { 'Content-Type': 'application/json' },
    }
  }

  async get(mediaId: string) {
    const media = await db.media.findFirst({
      where: { id: mediaId, status: 'READY', moderationState: { in: ['CLEAN', 'FLAGGED'] } },
    })
    if (!media) throw { statusCode: 404, message: 'Media not found' }
    return toMedia(media)
  }

  async uploadContent(
    mediaId: string,
    ownerId: string,
    input: { contentBase64: string; contentType: string },
  ) {
    const media = await db.media.findUnique({ where: { id: mediaId } })
    if (!media) throw { statusCode: 404, message: 'Media not found' }
    if (media.ownerId !== ownerId) throw { statusCode: 403, message: 'Not the media owner' }
    if (media.status !== 'UPLOADING' && media.status !== 'FAILED') {
      throw { statusCode: 409, message: 'Media is not accepting content' }
    }

    const contentType = (input.contentType.toLowerCase().split(';', 1)[0] ?? '').trim()
    const policy = TYPE_POLICY[media.kind]
    try {
      if (!policy || contentType !== media.contentType || !policy.contentTypes.has(contentType)) {
        throw new Error('Uploaded content type does not match the issued target')
      }
      const content = decodeBase64(input.contentBase64)
      assertContentSignature(media.kind, contentType, content)
      if (content.length > policy.maxBytes) {
        throw new Error(`Media exceeds the ${Math.floor(policy.maxBytes / 1024 / 1024)} MB limit`)
      }

      const stored = await db.$transaction(async (tx) => {
        const object = await storage.write(tx, mediaId, content)
        return tx.media.update({
          where: { id: mediaId },
          data: {
            status: 'UPLOADING',
            sizeBytes: object.sizeBytes,
            failureReason: null,
          },
        })
      })
      return toMedia(stored)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Media upload failed'
      await db.media.update({
        where: { id: mediaId },
        data: { status: 'FAILED', failureReason: message },
      })
      throw { statusCode: 400, message }
    }
  }

  async complete(
    mediaId: string,
    ownerId: string,
    input: { width?: number; height?: number; durationSeconds?: number } = {},
  ) {
    const media = await db.media.findUnique({
      where: { id: mediaId },
      include: { object: { select: { sizeBytes: true } } },
    })
    if (!media) throw { statusCode: 404, message: 'Media not found' }
    if (media.ownerId !== ownerId) throw { statusCode: 403, message: 'Not the media owner' }
    if (media.status !== 'UPLOADING' || !media.object) {
      throw { statusCode: 409, message: 'Upload content before completing media' }
    }

    const contentUrl = `/media/${media.id}/content`
    const ready = await db.media.update({
      where: { id: media.id },
      data: {
        status: 'READY',
        url: contentUrl,
        thumbnailUrl: media.kind === 'IMAGE' ? contentUrl : null,
        width: input.width,
        height: input.height,
        durationSeconds: input.durationSeconds,
        sizeBytes: media.object.sizeBytes,
        failureReason: null,
      },
    })
    return toMedia(ready)
  }

  async getContent(mediaId: string) {
    const object = await storage.read(mediaId)
    if (
      !object ||
      object.media.status !== 'READY' ||
      !['CLEAN', 'FLAGGED'].includes(object.media.moderationState)
    ) {
      throw { statusCode: 404, message: 'Media not found' }
    }
    return {
      content: Buffer.from(object.contentBytes),
      contentType: object.media.contentType ?? 'application/octet-stream',
      originalFilename: object.media.originalFilename,
      checksum: object.checksumSha256,
    }
  }

  async remove(mediaId: string, ownerId: string) {
    return db.$transaction(async (tx) => {
      const media = await tx.media.findUnique({ where: { id: mediaId } })
      if (!media) throw { statusCode: 404, message: 'Media not found' }
      if (media.ownerId !== ownerId) throw { statusCode: 403, message: 'Not the media owner' }
      if (media.status === 'REMOVED') return toMedia(media)

      const postLinks = await tx.postMedia.findMany({
        where: { mediaId },
        select: { postId: true },
      })
      const thumbnailPosts = await tx.post.findMany({
        where: { thumbnailMediaId: mediaId, deletedAt: null },
        select: { id: true, format: true },
      })
      if (thumbnailPosts.some((post) => post.format === 'STORY')) {
        throw {
          statusCode: 409,
          message: 'Replace the story thumbnail in the post editor before removing this image',
        }
      }
      await tx.post.updateMany({
        where: { thumbnailMediaId: mediaId },
        data: { thumbnailMediaId: null },
      })
      await tx.poll.updateMany({
        where: { thumbnailMediaId: mediaId },
        data: { thumbnailMediaId: null },
      })
      await tx.debate.updateMany({
        where: { thumbnailMediaId: mediaId },
        data: { thumbnailMediaId: null },
      })
      await tx.postMedia.deleteMany({ where: { mediaId } })
      await storage.remove(tx, mediaId)
      const removed = await tx.media.update({
        where: { id: mediaId },
        data: {
          status: 'REMOVED',
          moderationState: 'REMOVED',
          url: null,
          thumbnailUrl: null,
          sizeBytes: null,
          failureReason: null,
        },
      })

      for (const { postId } of postLinks) {
        await tx.post.update({ where: { id: postId }, data: { version: { increment: 1 } } })
        const post = await tx.post.findUniqueOrThrow({ where: { id: postId }, include: POST_INCLUDE })
        await appendPostEvent(tx, post, 'PostMediaRemoved')
      }
      return toMedia(removed)
    })
  }
}
