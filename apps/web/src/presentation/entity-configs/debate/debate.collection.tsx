import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Debate } from '@/domain/entities/debate/debate.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'

function statusTone(status: Debate['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'LIVE') return 'success'
  if (status === 'INTERRUPTED') return 'warning'
  if (status === 'SCHEDULED') return 'warning'
  if (status === 'COMPLETED' || status === 'ARCHIVED') return 'muted'
  return 'default'
}

export function buildDebateCollectionConfig(): CollectionConfig<Debate> {
  return {
    variant: 'directory',
    title: 'Debates',
    description: 'Scheduled, active, and completed debates.',
    emptyTitle: 'No debates yet',
    emptyDescription: 'Scheduled debates will appear here.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="flex items-start justify-between gap-3 py-2">
        <div className="min-w-0 flex-1 space-y-1">
          <NounLink to={`/debates/${item.id}`} className="block text-base leading-snug font-semibold text-foreground capitalize">
            {item.format.replaceAll('_', ' ').toLowerCase()} debate
          </NounLink>
          <p className="text-xs text-muted-foreground">
            {item.startAt ? new Date(item.startAt).toLocaleString() : 'Time not set'}
            {item.participants.length > 0 && (
              <span>
                {' · '}
                {item.participants.map((p) => p.publicName ?? p.campaignId).join(' vs ')}
              </span>
            )}
          </p>
        </div>
        <Badge tone={statusTone(item.status)}>{item.status.toLowerCase()}</Badge>
      </article>
    ),
  }
}
