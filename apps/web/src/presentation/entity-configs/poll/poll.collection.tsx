import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { PollSummary } from '@/domain/entities/poll/poll.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'

function statusTone(status: PollSummary['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'ACTIVE') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  if (status === 'CLOSED' || status === 'ARCHIVED') return 'muted'
  return 'default'
}

function OwnerNoun({ item }: { item: PollSummary }) {
  if (item.ownerType === 'CAMPAIGN' && item.ownerCampaignId) {
    return <CampaignNounLink campaignId={item.ownerCampaignId} className="text-sm" />
  }
  if (item.ownerType === 'PARTY' && item.ownerPartyId) {
    return <PartyNounLink partyId={item.ownerPartyId} className="text-sm" />
  }
  return <span className="text-sm text-muted-foreground">Platform</span>
}

export function buildPollCollectionConfig(): CollectionConfig<PollSummary> {
  return {
    variant: 'directory',
    title: 'Polls',
    description: 'Share your answers on the issues.',
    headerAction: <ActionLink className="whitespace-nowrap" to="/polls/new">Create poll</ActionLink>,
    emptyTitle: 'No polls yet',
    emptyDescription: 'Published polls will appear here.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="flex items-start justify-between gap-3 py-1">
        <div className="min-w-0 flex-1 space-y-1.5">
          <NounLink to={`/polls/${item.id}`} className="block text-base leading-snug">
            {item.purpose ?? 'Untitled poll'}
          </NounLink>
          <p className="text-sm text-muted-foreground">
            <OwnerNoun item={item} />
            <span>
              {' '}
              · {item.questionCount} {item.questionCount === 1 ? 'question' : 'questions'}
            </span>
          </p>
        </div>
        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
      </article>
    ),
  }
}
