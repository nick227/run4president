import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPollDetailRecordConfig } from '@/presentation/entity-configs/poll/poll.detail.record'
import { mapPoll, usePollQuery } from '@/application/queries/poll.queries'

export function PollRecordComposition() {
  const { pollId } = useParams<{ pollId: string }>()
  const query = usePollQuery(pollId!)
  const poll = query.data?.data ? mapPoll(query.data.data) : null

  if (!poll && !query.isLoading) {
    return <p className="text-muted-foreground">Poll not found.</p>
  }

  return (
    <RecordSurface
      config={poll ? buildPollDetailRecordConfig(poll) : { variant: 'public', title: '', sections: [] }}
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load poll.' : null}
    />
  )
}
