import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Party } from '@/domain/entities/party/party.model'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'

export function buildPartyRecordConfig(party: Party): RecordConfig {
  return {
    variant: 'public',
    title: party.name,
    subtitle: `@${party.handle} · ${party.status}`,
    headerActions: party.leaderCampaignId ? (
      <CampaignNounLink campaignId={party.leaderCampaignId} fallback="Party leader" />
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
