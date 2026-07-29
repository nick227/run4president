import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Poll } from '@/domain/entities/poll/poll.model'

export function buildPollRecordConfig(poll: Poll): RecordConfig {
  return {
    variant: 'public',
    title: poll.purpose || 'Poll',
    subtitle: poll.status,
    sections: [
      {
        id: 'questions',
        title: 'Questions',
        content: (
          <ul className="space-y-2 text-sm">
            {poll.questions.map((q) => (
              <li key={q.id}>
                {q.order + 1}. {q.wording ?? q.questionVersionId}
              </li>
            ))}
          </ul>
        ),
      },
    ],
  }
}
