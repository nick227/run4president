import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Party } from '@/domain/entities/party/party.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function buildPartyRecordConfig(party: Party): RecordConfig {
  return {
    variant: 'public',
    title: party.name,
    subtitle: `@${party.handle} · ${party.status}`,
    headerActions: party.leaderCampaignId ? (
      <ActionLink to={`/campaigns/${party.leaderCampaignId}`} variant="outline" className="primary-action">
        Party leader
      </ActionLink>
    ) : undefined,
    sections: [
      {
        id: 'platform',
        title: 'Platform',
        content: (
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {party.platformStatement ?? 'No platform statement yet.'}
          </p>
        ),
      },
    ],
  }
}
