import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildDebateRecordConfig } from '@/presentation/entity-configs/debate/debate.record'
import { mapDebate, useDebateQuery } from '@/application/queries/debate.queries'

export function DebateRecordComposition() {
  const { debateId } = useParams<{ debateId: string }>()
  const query = useDebateQuery(debateId!)
  const debate = query.data?.data ? mapDebate(query.data.data) : null

  if (!debate && !query.isLoading) {
    return <p className="text-muted-foreground">Debate not found.</p>
  }

  return (
    <RecordSurface
      config={debate ? buildDebateRecordConfig(debate) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load debate.' : null}
    />
  )
}
