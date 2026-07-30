import type { ReactNode } from 'react'
import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Post } from '@/domain/entities/post/post.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { Badge } from '@/presentation/ui/layout/Badge'
import { PostMediaViewer } from '@/presentation/capabilities/posts/PostMediaViewer'

export function buildPostRecordConfig(
  post: Post,
  options: { actions?: ReactNode; social?: ReactNode } = {},
): RecordConfig {
  const isPage = post.format === 'PAGE'
  return {
    variant: 'public',
    title: post.title || post.body?.slice(0, 120) || 'Post',
    hero: (
      <header className="space-y-4">
        {!isPage ? (
          <div className="flex items-center gap-3">
            <Avatar
              src={post.author.avatarUrl ? resolveMediaUrl(post.author.avatarUrl) : null}
              name={post.author.displayName}
              size="md"
            />
            <div className="min-w-0 flex-1">
              {post.campaignId ? (
                <ActionLink to={`/campaigns/${post.campaignId}`} variant="ghost" className="h-auto p-0">
                  {post.author.displayName}
                </ActionLink>
              ) : (
                <p className="font-medium">{post.author.displayName}</p>
              )}
              <p className="micro">{new Date(post.createdAt).toLocaleString()}</p>
            </div>
            {options.actions}
          </div>
        ) : null}

        <div className="space-y-2">
          {post.category ? <Badge tone="muted">{post.category.name}</Badge> : null}
          <div className="flex items-start justify-between gap-3">
            <h1 className="h1">{post.title || post.body?.slice(0, 120) || 'Post'}</h1>
            {isPage ? options.actions : null}
          </div>
          {post.tags.length ? (
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag) => <Badge key={tag.id} tone="muted">#{tag.name}</Badge>)}
            </div>
          ) : null}
        </div>
      </header>
    ),
    sections: [
      ...(post.media.length
        ? [{ id: 'media', content: <PostMediaViewer media={post.media} /> }]
        : []),
      {
        id: 'body',
        content: <p className="text-base whitespace-pre-wrap leading-relaxed">{post.body ?? ''}</p>,
      },
      ...(!isPage && options.social
        ? [{ id: 'engagement', title: 'Discussion', content: options.social }]
        : []),
    ],
  }
}
