import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Post } from '@/domain/entities/post/post.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function buildPostRecordConfig(post: Post): RecordConfig {
  return {
    variant: 'public',
    title: post.body?.slice(0, 120) || post.kind,
    subtitle: `${post.kind} · ${post.authorType === 'SYSTEM' ? 'System' : 'Campaign'}`,
    headerActions: post.campaignId ? (
      <ActionLink to={`/campaigns/${post.campaignId}`} variant="outline" className="primary-action">
        View campaign
      </ActionLink>
    ) : undefined,
    sections: [
      {
        id: 'body',
        title: 'Post',
        content: (
          <div className="space-y-3">
            <p className="text-base whitespace-pre-wrap leading-relaxed">{post.body ?? 'No body.'}</p>
            <p className="text-sm text-muted-foreground">
              {new Date(post.createdAt).toLocaleString()}
              {post.mediaIds.length > 0 ? ` · ${post.mediaIds.length} media` : ''}
            </p>
          </div>
        ),
      },
    ],
  }
}
