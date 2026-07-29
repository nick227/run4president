import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Debate } from '@/domain/entities/debate/debate.model'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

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
                  <Link to={`/campaigns/${p.campaignId}`} className="text-primary hover:underline">
                    {p.publicName ?? p.campaignId}
                  </Link>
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
