import { useState } from 'react'
import { Card, CardContent } from '@/presentation/ui/layout/Card'
import { Badge } from '@/presentation/ui/layout/Badge'
import { ChevronDown, ChevronUp } from 'lucide-react'

type Participant = { campaignId: string; status: string; publicName?: string; isMuted?: boolean }
type Report = { id: string; reasonCategory: string; subjectId: string }
type Message = { id: string; body: string }

type Props = {
  participants: Participant[]
  onToggleMute: (campaignId: string, isCurrentlyMuted: boolean) => void
  onRemove: (campaignId: string) => void
  reports: Report[]
  messages: Message[]
  onDeleteMessage: (messageId: string) => void
}

/**
 * Moderation is a distinct, occasional job — not something a debater or an
 * audience member needs in view by default. Collapsed by default so it
 * never crowds the chat; only rendered for moderators at all.
 */
export function DebateModeratorToolbar({
  participants,
  onToggleMute,
  onRemove,
  reports,
  messages,
  onDeleteMessage,
}: Props) {
  const [open, setOpen] = useState(false)
  const confirmed = participants.filter((p) => p.status === 'CONFIRMED')

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          Moderator tools
          {reports.length > 0 ? <Badge tone="danger">{reports.length}</Badge> : null}
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
      </button>

      {open ? (
        <CardContent className="space-y-4 pt-0">
          <div className="space-y-2 border-t border-border pt-3">
            <p className="micro">Participants</p>
            {confirmed.map((p) => (
              <div key={p.campaignId} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  {p.publicName ?? 'Unknown'}
                  {p.isMuted ? <Badge tone="warning" className="ml-2">Muted</Badge> : null}
                </span>
                <div className="flex shrink-0 gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleMute(p.campaignId, Boolean(p.isMuted))}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {p.isMuted ? 'Unmute' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(p.campaignId)}
                    className="text-xs font-medium text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {reports.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="micro">Reports</p>
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {reports.map((report) => {
                  const message = messages.find((m) => m.id === report.subjectId)
                  return (
                    <div key={report.id} className="space-y-1.5 rounded-md bg-destructive/5 p-2 text-sm">
                      <p className="text-xs font-medium text-destructive">{report.reasonCategory}</p>
                      {message ? <p className="truncate italic text-muted-foreground">"{message.body}"</p> : null}
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(report.subjectId)}
                        className="text-xs font-semibold text-destructive hover:underline"
                      >
                        Delete message
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  )
}
