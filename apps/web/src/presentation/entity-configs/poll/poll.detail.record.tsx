import { Link } from 'react-router-dom'
import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Poll } from '@/domain/entities/poll/poll.model'
import type { PollViewerStatus } from '@/presentation/capabilities/polls/PollViewerActions'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Button } from '@/presentation/ui/forms/Button'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { formatTakenAt } from '@/domain/entities/poll/poll.format'
import { routePath } from '@/app/routing/routeManifest'

export function buildPollDetailRecordConfig(
  poll: Poll,
  owner?: { canPublish: boolean; isPublishing: boolean; onPublish: () => void },
  viewer?: PollViewerStatus | null,
): RecordConfig {
  const canTake = poll.status === 'ACTIVE'
  return {
    variant: 'public',
    title: poll.purpose || 'Poll',
    subtitle: poll.description ?? undefined,
    headerActions: <Badge tone={canTake ? 'success' : 'muted'}>{poll.status}</Badge>,
    sections: [
      {
        id: 'action',
        content: (
          <div className="space-y-4">
            {poll.thumbnailMediaUrl ? (
              <img
                src={resolveMediaUrl(poll.thumbnailMediaUrl)}
                alt=""
                className="max-h-72 w-full rounded-md object-cover"
              />
            ) : null}
            {owner?.canPublish ? (
              <Button size="lg" className="primary-action" loading={owner.isPublishing} onClick={owner.onPublish}>
                Publish poll
              </Button>
            ) : viewer?.isLoading ? (
              <p className="text-sm text-muted-foreground">Checking your response…</p>
            ) : viewer?.completed ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {viewer.completedAt
                    ? `You took this poll on ${formatTakenAt(viewer.completedAt)}.`
                    : 'You have already taken this poll.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <ActionLink to={viewer.myResponseHref} size="lg" className="primary-action">
                    View my answers
                  </ActionLink>
                  {viewer.canTake ? (
                    <ActionLink to={viewer.takeHref} size="lg" variant="outline">
                      Retake poll
                    </ActionLink>
                  ) : null}
                </div>
              </div>
            ) : canTake ? (
              <ActionLink to={viewer?.takeHref ?? routePath('vote.poll.take', { pollId: poll.id })} size="lg" className="primary-action">
                {viewer?.requiresSignIn ? 'Sign in to take poll' : 'Take poll'}
              </ActionLink>
            ) : (
              <p className="text-sm text-muted-foreground">This poll is not accepting new answers.</p>
            )}
            {viewer?.completed && !viewer.canTake ? (
              <p className="text-xs text-muted-foreground">
                This poll is one-time only.{' '}
                <Link to={viewer.myResponseHref} className="text-primary hover:underline">
                  Review your answers
                </Link>
                .
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'meta',
        title: 'Details',
        content: (
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Owner: {poll.ownerType.toLowerCase()}</li>
            <li>
              {poll.questions.length} question{poll.questions.length === 1 ? '' : 's'}
            </li>
            <li>Revision {poll.allowRevision ? 'allowed' : 'locked (one-time)'}</li>
            <li>Partial completion {poll.allowPartialCompletion ? 'allowed' : 'required full'}</li>
          </ul>
        ),
      },
      {
        id: 'questions',
        title: 'Questions',
        content: (
          <ul className="space-y-3 text-sm">
            {poll.questions.map((q) => (
              <li key={q.id} className="leading-relaxed">
                {q.order + 1}. {q.wording ?? q.questionVersionId}
              </li>
            ))}
          </ul>
        ),
      },
    ],
  }
}
