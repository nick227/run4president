import { Eye } from 'lucide-react'
import { Card, CardContent } from '@/presentation/ui/layout/Card'
import { VoteTallyBars } from './VoteTallyBars'

type Participant = { campaignId: string; publicName?: string }
type Result = { campaignId?: string; votes?: number; percentage?: number }

const REACTIONS = [
  { emoji: '👏', kind: 'CLAP', label: 'Clap' },
  { emoji: '👍', kind: 'AGREE', label: 'Agree' },
  { emoji: '👎', kind: 'DISAGREE', label: 'Disagree' },
] as const

type Props = {
  participants: Participant[]
  reactions: Record<string, number>
  results?: Result[]
  viewerCount: number
}

/**
 * What debaters see of the audience: a read-only mirror of reactions and
 * the vote tally so far. No buttons — reacting and voting are the
 * audience's job, not theirs; this is purely "here's how it's landing."
 */
export function DebateAudienceSummary({ participants, reactions, results, viewerCount }: Props) {
  const hasVotes = (results ?? []).some((r) => (r.votes ?? 0) > 0)

  return (
    <Card>
      <CardContent className="space-y-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="micro">Audience summary</p>
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>{viewerCount} {viewerCount === 1 ? 'viewer' : 'viewers'}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {REACTIONS.map((r) => (
            <div key={r.kind} className="flex flex-col items-center gap-1 rounded-md bg-muted py-2" aria-label={r.label}>
              <span className="text-xl" aria-hidden="true">{r.emoji}</span>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {reactions[r.kind] ?? 0}
              </span>
            </div>
          ))}
        </div>
        {hasVotes ? (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="micro">Vote so far</p>
            <VoteTallyBars participants={participants} results={results} />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
