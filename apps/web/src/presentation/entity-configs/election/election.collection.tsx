import { Landmark } from 'lucide-react'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Election } from '@/domain/entities/election/election.model'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import { Badge } from '@/presentation/ui/layout/Badge'
import { DirectoryThumbnail } from '@/presentation/ui/layout/DirectoryThumbnail'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { routePath } from '@/app/routing/routeManifest'

function statusTone(status: Election['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'OPEN') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  return 'muted'
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function termTitle(item: Election) {
  return `${formatDate(item.windowStart)} – ${formatDate(item.windowEnd)}`
}

function voteLabel(n: number) {
  return `${n} vote${n === 1 ? '' : 's'}`
}

export function buildElectionCollectionConfig(opts: {
  title?: string
  emptyTitle: string
  emptyDescription?: string
}): CollectionConfig<Election> {
  return {
    variant: 'directory',
    title: opts.title,
    emptyTitle: opts.emptyTitle,
    emptyDescription: opts.emptyDescription,
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => {
      const total = item.participation?.totalVotes
      const mine = item.myVotes?.voteCount
      return (
        <article className="directory-row">
          <DirectoryThumbnail fallbackIcon={Landmark} />
          <div className="directory-body">
            <div className="directory-header">
              <NounLink
                to={routePath('vote.president.term', { electionId: item.id })}
                className="directory-title font-semibold text-foreground"
              >
                {termTitle(item)}
              </NounLink>
              <Badge tone={statusTone(item.status)} className="shrink-0">
                {humanizeEnumLabel(item.status)}
              </Badge>
            </div>
            {total != null ? (
              <p className="directory-description">{voteLabel(total)}</p>
            ) : null}
            {mine != null && mine > 0 ? (
              <p className="directory-meta">You: {voteLabel(mine)}</p>
            ) : null}
          </div>
        </article>
      )
    },
  }
}
