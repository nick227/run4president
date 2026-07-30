import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildElectionDetailRecordConfig } from '@/presentation/entity-configs/election/election.record'
import { useElectionQuery, useElectionResultsQuery } from '@/application/queries/election.queries'
import { ElectionResultRow } from '@/presentation/capabilities/election-results/ElectionResultRow'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'

export function ElectionRecordComposition() {
  const { electionId } = useParams<{ electionId: string }>()
  const election = useElectionQuery(electionId!)
  const results = useElectionResultsQuery(electionId!)

  const raw = election.data?.data
  if (!raw && !election.isLoading) {
    return <p className="text-muted-foreground">Election not found.</p>
  }

  const resultsData = results.data?.data
  const candidates = resultsData?.candidates ?? []

  const standingsSection = results.isLoading ? null : candidates.length === 0 ? (
    <EmptyState title="No votes in this term yet" />
  ) : (
    <div className="space-y-1">
      {candidates.map((c) => (
        <ElectionResultRow
          key={c.electionCandidateId}
          campaignId={c.campaignId}
          voteCount={c.voteCount}
          rank={c.rank}
        />
      ))}
    </div>
  )

  const config = raw ? buildElectionDetailRecordConfig(raw, resultsData, standingsSection) : null

  return (
    <RecordSurface
      config={config ?? { variant: 'public', title: '', sections: [] }}
      isLoading={election.isLoading}
      errorMessage={election.error ? 'Could not load this election.' : null}
    />
  )
}
