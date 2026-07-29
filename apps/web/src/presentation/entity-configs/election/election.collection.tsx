import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { Election } from '@/domain/entities/election/election.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'

const KIND_LABEL: Record<Election['kind'], string> = {
  PRESIDENTIAL_RANKING: 'Presidential term',
  PARTY_LEADERSHIP: 'Party leadership',
}

function statusTone(status: Election['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'OPEN') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  return 'muted'
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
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
    renderItem: ({ item }) => (
      <article className="flex items-start justify-between gap-3 py-1">
        <div className="min-w-0 flex-1 space-y-1.5">
          <NounLink to={`/elections/${item.id}`} className="block text-base leading-snug">
            {KIND_LABEL[item.kind]}
          </NounLink>
          <p className="text-sm text-muted-foreground">
            {formatDate(item.windowStart)} – {formatDate(item.windowEnd)}
          </p>
          {item.kind === 'PARTY_LEADERSHIP' && item.partyId ? (
            <p className="text-sm text-muted-foreground">
              Party: <PartyNounLink partyId={item.partyId} className="text-sm" />
            </p>
          ) : null}
        </div>
        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
      </article>
    ),
  }
}
