type Participant = { campaignId: string; publicName?: string }
type Result = { campaignId?: string; votes?: number; percentage?: number }

/** Shared read-only rendering of a vote tally — used by both the
 * audience's final-outcome view and the debater's live summary. */
export function VoteTallyBars({ participants, results }: { participants: Participant[]; results?: Result[] }) {
  return (
    <div className="space-y-2">
      {(results ?? []).map((r, index) => {
        const name = participants.find((p) => p.campaignId === r.campaignId)?.publicName ?? 'Unknown'
        const percentage = r.percentage ?? 0
        return (
          <div key={r.campaignId ?? index} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>{name}</span>
              <span className="font-medium">{percentage}% · {r.votes ?? 0}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
