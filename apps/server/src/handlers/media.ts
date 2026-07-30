import { MediaService } from '../services/MediaService'

const mediaService = new MediaService()

export async function createMediaUpload(request: any, reply: any) {
  const target = await mediaService.createUpload(request.user.id, request.body)
  return reply.status(201).send({ data: target })
}

export async function uploadMediaContent(request: any, reply: any) {
  const media = await mediaService.uploadContent(request.params.mediaId, request.user.id, request.body)
  return reply.send({ data: media })
}

export async function completeMediaUpload(request: any, reply: any) {
  const media = await mediaService.complete(request.params.mediaId, request.user.id, request.body ?? {})
  return reply.send({ data: media })
}

export async function getMedia(request: any, reply: any) {
  const media = await mediaService.get(request.params.mediaId)
  return reply.send({ data: media })
}

export async function getMediaContent(request: any, reply: any) {
  const object = await mediaService.getContent(request.params.mediaId)
  const disposition = request.query?.download === '1' ? 'attachment' : 'inline'
  const encodedFilename = encodeURIComponent(object.originalFilename ?? 'attachment')
    .replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  return reply
    .type(object.contentType)
    .header('Content-Disposition', `${disposition}; filename*=UTF-8''${encodedFilename}`)
    .header('ETag', `"${object.checksum}"`)
    .header('Cache-Control', 'public, max-age=31536000, immutable')
    .send(object.content)
}

export async function removeMedia(request: any, reply: any) {
  const media = await mediaService.remove(request.params.mediaId, request.user.id)
  return reply.send({ data: media })
}
