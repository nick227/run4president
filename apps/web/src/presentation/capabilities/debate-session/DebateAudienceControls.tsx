import { Eye } from 'lucide-react'
import { Card, CardContent } from '@/presentation/ui/layout/Card'
import { Button } from '@/presentation/ui/forms/Button'
import { VoteTallyBars } from './VoteTallyBars'

type Participant = { campaignId: string; status: string; publicName?: string }
type Result = { campaignId?: string; votes?: number; percentage?: number }

const REACTIONS = [
  { emoji: '👏', kind: 'CLAP', label: 'Clap' },
  { emoji: '👍', kind: 'AGREE', label: 'Agree' },
  { emoji: '👎', kind: 'DISAGREE', label: 'Disagree' },
] as const

type Props = {
  isFinal: boolean
  participants: Participant[]
  reactions: Record<string, number>
  onReact: (kind: string) => void
  isReacting: boolean
  results?: Result[]
  onVote: (campaignId: string) => void
  isVoting: boolean
  viewerCount: number
}

/**
 * Everything a spectator can do: react, and pick a winner once it's over.
 * Only ever rendered for viewers who aren't a confirmed debate participant
 * — debaters get the chat, this is the audience's control surface, not
 * theirs.
 */
export function DebateAudienceControls({
  isFinal,
  participants,
  reactions,
  onReact,
  isReacting,
  results,
  onVote,
  isVoting,
  viewerCount,
}: Props) {
  const confirmed = participants.filter((p) => p.status === 'CONFIRMED')

  return (
    <Card>
      <CardContent className="space-y-4 pt-4">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>{viewerCount} {viewerCount === 1 ? 'viewer' : 'viewers'}</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {REACTIONS.map((r) => (
            <button
              key={r.kind}
              type="button"
              onClick={() => onReact(r.kind)}
              disabled={isReacting}
              className="flex flex-col items-center gap-1 rounded-md bg-muted py-2 transition-colors hover:bg-accent disabled:opacity-50"
              aria-label={r.label}
            >
              <span className="text-xl" aria-hidden="true">{r.emoji}</span>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {reactions[r.kind] ?? 0}
              </span>
            </button>
          ))}
        </div>

        {isFinal ? (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="micro">Final outcome</p>
            <VoteTallyBars participants={participants} results={results} />
          </div>
        ) : (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="micro">Cast your vote</p>
            <div className="grid grid-cols-2 gap-2">
              {confirmed.map((p) => (
                <Button key={p.campaignId} size="sm" variant="outline" disabled={isVoting} onClick={() => onVote(p.campaignId)}>
                  {p.publicName ?? 'Candidate'}
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
