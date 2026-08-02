import { Link, useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { mapPoll, useMyPollResponseQuery, usePollQuery } from '@/application/queries/poll.queries'
import { formatPollAnswer, formatTakenAt } from '@/domain/entities/poll/poll.format'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { PageSpinner } from '@/presentation/ui/feedback/Spinner'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'

export function PollMyResponseComposition() {
  const { pollId } = useParams<{ pollId: string }>()
  const pollQuery = usePollQuery(pollId!)
  const myResponse = useMyPollResponseQuery(pollId!)
  const poll = pollQuery.data?.data ? mapPoll(pollQuery.data.data) : null
  const pollLabel = poll?.purpose ?? poll?.questions[0]?.wording ?? 'Poll'
  usePageBreadcrumbs([
    { label: 'Vote', to: '/vote' },
    { label: 'Polls', to: routePath('vote.polls') },
    { label: pollLabel, to: routePath('vote.poll', { pollId: pollId! }) },
    { label: 'My response' },
  ])
  const response = myResponse.data?.data ?? null

  if (pollQuery.isLoading || myResponse.isLoading) return <PageSpinner />

  if (!poll) {
    return <p className="text-muted-foreground">Poll not found.</p>
  }

  if (!response || response.status !== 'COMPLETED') {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">You have not completed this poll yet.</p>
        {poll.status === 'ACTIVE' ? (
          <ActionLink to={routePath('vote.poll.take', { pollId: poll.id })} size="lg" className="primary-action">
            Take poll
          </ActionLink>
        ) : (
          <ActionLink to={routePath('vote.poll', { pollId: poll.id })} variant="outline">
            Back to poll
          </ActionLink>
        )}
      </div>
    )
  }

  const answersByQuestion = new Map(
    (response.answers ?? [])
      .filter((a) => a.isCurrent !== false)
      .map((a) => [a.pollQuestionId, a]),
  )

  return (
    <RecordSurface
      config={{
        variant: 'public',
        title: poll.purpose || 'Your poll answers',
        subtitle: response.completedAt
          ? `Submitted ${formatTakenAt(response.completedAt)}`
          : 'Your completed response',
        headerActions: <Badge tone="muted">Read only</Badge>,
        sections: [
          {
            id: 'answers',
            title: 'Your answers',
            content: (
              <ul className="space-y-4">
                {poll.questions
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((q) => {
                    const answer = answersByQuestion.get(q.id)
                    return (
                      <li key={q.id} className="space-y-1 border-b border-border pb-4 last:border-0">
                        <p className="text-sm text-muted-foreground">
                          {q.order + 1}. {q.wording ?? 'Question'}
                        </p>
                        <p className="text-base font-medium">
                          {answer
                            ? formatPollAnswer(answer.valueJson, q.options)
                            : '—'}
                        </p>
                      </li>
                    )
                  })}
              </ul>
            ),
          },
          {
            id: 'actions',
            content: (
              <div className="flex flex-wrap gap-2">
                <ActionLink to={routePath('vote.poll', { pollId: poll.id })} variant="outline">
                  Back to poll
                </ActionLink>
                {poll.status === 'ACTIVE' && poll.allowRevision ? (
                  <ActionLink to={routePath('vote.poll.take', { pollId: poll.id })} className="primary-action">
                    Retake poll
                  </ActionLink>
                ) : null}
                <Link to="/" className="text-sm text-primary hover:underline self-center px-2">
                  Back to Home
                </Link>
              </div>
            ),
          },
        ],
      }}
    />
  )
}
