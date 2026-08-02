import { Landmark } from 'lucide-react'
import type { Contest } from '@/domain/entities/contest/contest.model'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import { Badge } from '@/presentation/ui/layout/Badge'
import { DirectoryThumbnail } from '@/presentation/ui/layout/DirectoryThumbnail'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import { publicVoteType } from '@/domain/entities/contest/contest.presentation'
import { contestPath } from '@/app/routing/voteRoutes'

function tone(status: string): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'OPEN') return 'success'
  if (status.includes('NOMINATION') || status === 'UNDER_REVIEW') return 'warning'
  return 'muted'
}

export function buildContestCollectionConfig(title?: string): CollectionConfig<Contest> {
  return {
    variant: 'directory',
    title,
    emptyTitle: 'No community elections yet',
    emptyDescription: 'Create the first public election or community vote in this category.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="directory-row">
        <DirectoryThumbnail fallbackIcon={Landmark} />
        <div className="directory-body">
          <div className="directory-header">
            <NounLink to={contestPath(item.kind, item.id)} className="directory-title font-semibold text-foreground">{item.title}</NounLink>
            <Badge tone={tone(item.status)}>{humanizeEnumLabel(item.status)}</Badge>
          </div>
          <p className="directory-description">{item.office?.title ?? publicVoteType(item.kind).label} · {item.category.name}</p>
          <p className="directory-meta">{item.eligibleOptionCount ?? 0} {publicVoteType(item.kind).optionPluralLabel} · {item.ballotCount ?? 0} ballots</p>
        </div>
      </article>
    ),
  }
}
