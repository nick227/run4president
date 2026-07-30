import { MessageSquare } from 'lucide-react'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Debate } from '@/domain/entities/debate/debate.model'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { DirectoryEyebrow } from '@/presentation/ui/layout/DirectoryEyebrow'
import { DirectoryThumbnail } from '@/presentation/ui/layout/DirectoryThumbnail'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

function statusTone(status: Debate['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'LIVE') return 'success'
  if (status === 'INTERRUPTED') return 'warning'
  if (status === 'SCHEDULED') return 'warning'
  if (status === 'COMPLETED' || status === 'ARCHIVED' || status === 'CANCELED') return 'muted'
  return 'default'
}

function DebateOwner({ item }: { item: Debate }) {
  if (item.initiatorCampaignId) {
    return (
      <CampaignNounLink
        campaignId={item.initiatorCampaignId}
        className="text-xs font-medium"
      />
    )
  }
  const lead = item.participants[0]
  if (lead?.campaignId) {
    return (
      <CampaignNounLink
        campaignId={lead.campaignId}
        className="text-xs font-medium"
        fallback={lead.publicName ?? 'Candidate'}
      />
    )
  }
  return <span>Debate</span>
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
      <article className="directory-row">
        <DirectoryThumbnail
          src={item.thumbnailMediaUrl ? resolveMediaUrl(item.thumbnailMediaUrl) : null}
          fallbackIcon={MessageSquare}
        />
        <div className="directory-body">
          <DirectoryEyebrow
            owner={<DebateOwner item={item} />}
            typeLabel="Debate"
            at={item.startAt}
          />
          <div className="directory-header">
            <NounLink
              to={`/debates/${item.id}`}
              className="directory-title font-semibold text-foreground"
            >
              {item.title || `${item.format.replaceAll('_', ' ').toLowerCase()} debate`}
            </NounLink>
            <Badge tone={statusTone(item.status)} className="shrink-0">
              {humanizeEnumLabel(item.status)}
            </Badge>
          </div>
          {item.description ? (
            <p className="directory-description">{item.description}</p>
          ) : null}
          <p className="directory-meta">
            {item.durationMinutes ? `${item.durationMinutes} min` : null}
            {item.participants.length > 0 ? (
              <span>
                {item.durationMinutes ? ' · ' : ''}
                {item.participants.map((p) => p.publicName ?? p.campaignId).join(' vs ')}
              </span>
            ) : null}
          </p>
        </div>
      </article>
    ),
  }
}
