import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Poll } from '@/domain/entities/poll/poll.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'

export function buildPollDetailRecordConfig(poll: Poll): RecordConfig {
  const canTake = poll.status === 'ACTIVE'
  return {
    variant: 'public',
    title: poll.purpose || 'Poll',
    headerActions: <Badge tone={canTake ? 'success' : 'muted'}>{poll.status}</Badge>,
    sections: [
      {
        id: 'action',
        content: canTake ? (
          <ActionLink to={`/polls/${poll.id}/take`} size="lg" className="primary-action">
            Take poll
          </ActionLink>
        ) : (
          <p className="text-sm text-muted-foreground">This poll is not accepting new answers.</p>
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
            <li>Revision {poll.allowRevision ? 'allowed' : 'locked'}</li>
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
