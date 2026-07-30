import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { formatPollResultsSummary } from '@/domain/entities/poll/poll.format'

type PollOption = { value: string | number; label: string }
type PollAggregate = { pollQuestionId: string; tally: Record<string, number> }

function payloadOptions(value: unknown): PollOption[] {
  if (!Array.isArray(value)) return []
  return value.filter((option): option is PollOption => Boolean(option)
    && typeof option === 'object'
    && (typeof (option as PollOption).value === 'string' || typeof (option as PollOption).value === 'number')
    && typeof (option as PollOption).label === 'string')
}

function payloadQuestions(value: unknown): PollAggregate[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is PollAggregate => Boolean(entry)
    && typeof entry === 'object'
    && typeof (entry as PollAggregate).pollQuestionId === 'string'
    && Boolean((entry as PollAggregate).tally))
}

/** One-line public results for River poll cards when results are visible. */
export function PollResultsSummary({ item }: { item: RiverItem }) {
  const payload = item.renderPayload
  if (payload.resultsVisible !== true) return null

  const sampleSize = typeof payload.sampleSize === 'number' ? payload.sampleSize : 0
  const summary = formatPollResultsSummary({
    sampleSize,
    answerType: typeof payload.answerType === 'string' ? payload.answerType : null,
    options: payloadOptions(payload.options),
    questions: payloadQuestions(payload.questions),
    pollQuestionId: typeof payload.pollQuestionId === 'string' ? payload.pollQuestionId : null,
  })
  if (!summary) return null

  return (
    <p className="text-sm text-muted-foreground" aria-label="Current poll results">
      {summary}
    </p>
  )
}
