import type { PostMedia } from '@/domain/entities/post/post.model'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

export function PostMediaViewer({ media }: { media: PostMedia[] }) {
  if (!media.length) return null

  return (
    <div className="space-y-4">
      {media.map((item) => {
        if (!item.url) return null
        const url = resolveMediaUrl(item.url)
        if (item.kind === 'VIDEO') {
          return (
            <video
              key={item.id}
              src={url}
              controls
              playsInline
              preload="metadata"
              className="max-h-[70vh] w-full rounded-lg bg-black"
            />
          )
        }
        if (item.kind === 'AUDIO') {
          return <audio key={item.id} src={url} controls className="w-full" />
        }
        if (item.kind === 'IMAGE') {
          return <img key={item.id} src={url} alt="" className="max-h-[75vh] w-full rounded-lg object-contain bg-muted" />
        }
        return null
      })}
    </div>
  )
}
