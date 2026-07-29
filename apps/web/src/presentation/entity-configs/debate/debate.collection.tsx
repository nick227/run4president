import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Debate } from '@/domain/entities/debate/debate.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

function statusTone(status: Debate['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'LIVE') return 'success'
  if (status === 'INTERRUPTED') return 'warning'
  if (status === 'SCHEDULED') return 'warning'
  if (status === 'COMPLETED' || status === 'ARCHIVED' || status === 'CANCELED') return 'muted'
  return 'default'
}

export function buildDebateCollectionConfig(overrides?: {
  title?: string
  description?: string
  emptyTitle?: string
  emptyDescription?: string
}): CollectionConfig<Debate> {
  return {
    variant: 'directory',
    title: overrides?.title ?? 'Debates',
    description: overrides?.description ?? 'Scheduled, active, and completed debates.',
    emptyTitle: overrides?.emptyTitle ?? 'No debates yet',
    emptyDescription: overrides?.emptyDescription ?? 'Scheduled debates will appear here.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="flex items-start gap-3 py-2">
        {item.thumbnailMediaUrl ? (
          <img
            src={resolveMediaUrl(item.thumbnailMediaUrl)}
            alt=""
            className="h-14 w-20 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="h-14 w-20 shrink-0 rounded-md bg-muted" aria-hidden />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-3">
            <NounLink to={`/debates/${item.id}`} className="block text-base leading-snug font-semibold text-foreground">
              {item.title || `${item.format.replaceAll('_', ' ').toLowerCase()} debate`}
            </NounLink>
            <Badge tone={statusTone(item.status)}>{item.status.toLowerCase()}</Badge>
          </div>
          {item.description ? (
            <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {item.durationMinutes ? `${item.durationMinutes} min · ` : ''}
            {item.startAt ? new Date(item.startAt).toLocaleString() : 'Time not set'}
            {item.participants.length > 0 && (
              <span>
                {' · '}
                {item.participants.map((p) => p.publicName ?? p.campaignId).join(' vs ')}
              </span>
            )}
          </p>
        </div>
      </article>
    ),
  }
}
