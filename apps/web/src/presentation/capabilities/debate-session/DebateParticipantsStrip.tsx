import { Avatar } from '@/presentation/ui/layout/Avatar'
import { CampaignProfileLink } from '@/presentation/capabilities/campaign-noun/CampaignProfileLink'

type Participant = { campaignId: string; status: string; publicName?: string }

type Props = {
  participants: Participant[]
  onlineCampaigns: string[]
}

/** Minimal "who's debating" context — a name row, not a roster panel.
 * Shown identically to debaters and audience; no controls live here. */
export function DebateParticipantsStrip({ participants, onlineCampaigns }: Props) {
  const confirmed = participants.filter((p) => p.status === 'CONFIRMED')
  if (confirmed.length === 0) return null

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b border-border bg-surface/70 px-4 py-3 sm:px-6">
      <span className="micro">On stage</span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {confirmed.map((p) => {
          const isOnline = onlineCampaigns.includes(p.campaignId)
          return (
            <CampaignProfileLink
              key={p.campaignId}
              campaignId={p.campaignId}
              className="group flex items-center gap-2 rounded-full pr-2 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="relative">
                <Avatar name={p.publicName} size="sm" />
                <span
                  className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface ${isOnline ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`}
                  aria-label={isOnline ? 'Online' : 'Offline'}
                />
              </span>
              <span className="font-medium text-foreground group-hover:text-primary">{p.publicName ?? 'Unknown'}</span>
            </CampaignProfileLink>
          )
        })}
      </div>
    </div>
  )
}
