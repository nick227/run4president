import type { ReactNode } from 'react'
import type { LocalPost } from '@/application/state/localPosts'
import { STOCK_AUDIO_TRACKS } from '@/infrastructure/media/stock-audio'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

/** Shared post card for River + Profile — same alignment and hierarchy everywhere. */
export function LocalPostCard({ post }: { post: LocalPost }) {
  const sound = STOCK_AUDIO_TRACKS.find((t) => t.id === post.stockAudioId)

  return (
    <article className="space-y-2 border-b border-border py-4 last:border-b-0">
      <p className="text-xs text-muted-foreground">
        {post.kind === 'TEXT' ? 'Text' : post.kind === 'IMAGE' ? 'Image' : 'Video'}
        <span className="mx-1.5 text-border">·</span>
        {new Date(post.createdAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}
      </p>
      {post.body ? <p className="text-sm whitespace-pre-wrap leading-relaxed">{post.body}</p> : null}
      {post.kind === 'IMAGE' && post.previewUrl ? (
        <img src={post.previewUrl} alt="" className="max-h-64 w-full rounded-md object-cover" />
      ) : null}
      {post.kind === 'IMAGE' && !post.previewUrl ? (
        <p className="text-xs text-muted-foreground">Image unavailable after reload</p>
      ) : null}
      {post.kind === 'VIDEO' && post.previewUrl ? (
        <div className="space-y-1">
          <video
            src={post.previewUrl}
            className="max-h-64 w-full rounded-md bg-black object-cover"
            controls
            playsInline
          />
          {sound && sound.id !== 'none' ? (
            <p className="text-xs text-muted-foreground">{sound.title}</p>
          ) : null}
        </div>
      ) : null}
      {post.kind === 'VIDEO' && !post.previewUrl ? (
        <p className="text-xs text-muted-foreground">Video unavailable after reload</p>
      ) : null}
    </article>
  )
}

export function LocalPostList({
  posts,
  empty,
}: {
  posts: LocalPost[]
  empty?: ReactNode
}) {
  if (posts.length === 0) return <>{empty ?? null}</>
  return (
    <div>
      {posts.map((post) => (
        <LocalPostCard key={post.id} post={post} />
      ))}
    </div>
  )
}

export function ComposeLink({
  to,
  children = 'New post',
}: {
  to: 'river' | 'profile'
  children?: ReactNode
}) {
  return (
    <ActionLink to={`/compose?to=${to}`} className="primary-action">
      {children}
    </ActionLink>
  )
}
