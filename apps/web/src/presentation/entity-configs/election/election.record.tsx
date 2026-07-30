import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Election, ElectionResults } from '@/domain/entities/election/election.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'

function statusTone(status: Election['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'OPEN') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  return 'muted'
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

function voteLabel(n: number) {
  return `${n} vote${n === 1 ? '' : 's'}`
}

export function buildElectionDetailRecordConfig(
  election: Election,
  results: ElectionResults | undefined,
  standingsSection: ReactNode,
): RecordConfig {
  const totalVotes = results?.participation.totalVotes ?? election.participation?.totalVotes
  const myVotes = results?.myVotes ?? election.myVotes
  const isAuthViewer = myVotes !== undefined && myVotes !== null

  const sections: RecordConfig['sections'] = [
    {
      id: 'participation',
      title: 'Participation',
      content: (
        <div className="space-y-1 text-sm">
          <p>
            {totalVotes == null ? '—' : voteLabel(totalVotes)} cast in this term
          </p>
          {election.status === 'OPEN' ? (
            <p className="text-muted-foreground">
              Tally is live through now — votes keep counting until the term ends.
            </p>
          ) : null}
        </div>
      ),
    },
  ]

  if (isAuthViewer) {
    sections.push({
      id: 'my-votes',
      title: 'Your votes',
      content:
        myVotes.voteCount === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven&apos;t cast a vote in this term yet.{' '}
            <Link to="/candidates" className="text-primary underline-offset-2 hover:underline">
              Browse candidates
            </Link>
          </p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>{voteLabel(myVotes.voteCount)} from you</p>
            <ul className="space-y-1">
              {myVotes.byCampaign.map((row) => (
                <li key={row.campaignId} className="flex items-baseline justify-between gap-3">
                  <CampaignNounLink campaignId={row.campaignId} />
                  <span className="text-muted-foreground shrink-0">{voteLabel(row.voteCount)}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
    })
  }

  sections.push(
    {
      id: 'standings',
      title: 'Standings',
      content: standingsSection,
    },
    {
      id: 'methodology',
      title: 'Methodology',
      content: (
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>Result state: {election.resultState.replaceAll('_', ' ').toLowerCase()}</li>
          <li>Methodology version: {election.methodologyVersion ?? 'unversioned'}</li>
          {election.kind === 'PRESIDENTIAL_RANKING' ? (
            <li>Tally source: continuous presidential voting within this term&apos;s window</li>
          ) : (
            <li>Tally source: one ballot per eligible party member</li>
          )}
        </ul>
      ),
    },
  )

  return {
    variant: 'public',
    title: formatDate(election.windowStart) + ' – ' + formatDate(election.windowEnd),
    subtitle: election.kind === 'PRESIDENTIAL_RANKING' ? 'Presidential term' : 'Party leadership election',
    headerActions: <Badge tone={statusTone(election.status)}>{election.status}</Badge>,
    sections,
  }
}
