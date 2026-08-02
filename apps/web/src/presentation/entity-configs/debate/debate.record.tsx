import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Debate } from '@/domain/entities/debate/debate.model'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'

export function buildDebateRecordConfig(debate: Debate): RecordConfig {
  const isLive = debate.status === 'LIVE' || debate.status === 'INTERRUPTED'
  return {
    variant: debate.status === 'ARCHIVED' ? 'archived' : debate.status === 'SCHEDULED' ? 'scheduled' : 'public',
    title: debate.title || `${debate.format.replaceAll('_', ' ')} debate`,
    subtitle: `${debate.status}${debate.durationMinutes ? ` · ${debate.durationMinutes} min` : ''}`,
    sections: [
      ...(debate.thumbnailMediaUrl
        ? [
            {
              id: 'thumbnail',
              title: 'Cover',
              content: (
                <img
                  src={resolveMediaUrl(debate.thumbnailMediaUrl)}
                  alt=""
                  className="max-h-64 w-full rounded-md object-cover"
                />
              ),
            },
          ]
        : []),
      ...(debate.description
        ? [
            {
              id: 'description',
              title: 'About',
              content: <p className="text-sm text-muted-foreground whitespace-pre-wrap">{debate.description}</p>,
            },
          ]
        : []),
      {
        id: 'schedule',
        title: 'Schedule',
        content: (
          <p className="text-sm text-muted-foreground">
            {debate.startAt
              ? new Date(debate.startAt).toLocaleString()
              : 'Start time not set.'}
            {debate.lockAt ? ` · Ends ~ ${new Date(debate.lockAt).toLocaleString()}` : ''}
            {isLive ? ' · Live now' : ''}
          </p>
        ),
      },
      {
        id: 'participants',
        title: 'Participants',
        content: (
          <ul className="space-y-2 text-sm">
            {debate.participants.length === 0 ? (
              <li className="text-muted-foreground">No participants listed.</li>
            ) : (
              debate.participants.map((p) => (
                <li key={p.campaignId}>
                  <CampaignNounLink campaignId={p.campaignId} fallback={p.publicName ?? 'Candidate'} />
                  <span className="text-muted-foreground"> · {p.status}</span>
                </li>
              ))
            )}
          </ul>
        ),
      },
    ],
  }
}
