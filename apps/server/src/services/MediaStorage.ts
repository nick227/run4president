import { createHash } from 'crypto'
import { db } from '@project/db'

// Storage seam for the MVP. Bytes live in a separate table so normal Media
// reads never hydrate them. An S3-compatible implementation can replace
// this class without changing MediaService, post IDs, or event snapshots.
export class DatabaseMediaStorage {
  async write(tx: any, mediaId: string, content: Buffer) {
    const checksumSha256 = createHash('sha256').update(content).digest('hex')
    return tx.mediaObject.upsert({
      where: { mediaId },
      create: {
        mediaId,
        contentBytes: content,
        checksumSha256,
        sizeBytes: content.length,
      },
      update: {
        contentBytes: content,
        checksumSha256,
        sizeBytes: content.length,
      },
    })
  }

  async read(mediaId: string) {
    return db.mediaObject.findUnique({
      where: { mediaId },
      include: {
        media: {
          select: {
            status: true,
            moderationState: true,
            contentType: true,
            originalFilename: true,
          },
        },
      },
    })
  }

  async remove(tx: any, mediaId: string) {
    await tx.mediaObject.deleteMany({ where: { mediaId } })
  }
}
