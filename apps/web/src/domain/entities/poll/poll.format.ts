/** Shared poll answer / results formatting for River, HQ, and my-response views. */

export type PollAnswerOption = { value: string; label: string }

export function formatPollAnswer(
  value: unknown,
  options?: PollAnswerOption[] | null,
): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>
    if ('choice' in v) {
      const choices = Array.isArray(v.choice) ? v.choice.map(String) : [String(v.choice)]
      return choices
        .map((c) => options?.find((o) => o.value === c)?.label ?? c)
        .join(', ')
    }
    if ('value' in v) return String(v.value)
    if ('text' in v) return String(v.text)
    return JSON.stringify(value)
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map((v) => String(v)).join(', ')
  return String(value)
}

export function formatTakenAt(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

type TallyOption = { value: string | number; label: string }
type QuestionAggregate = { pollQuestionId: string; tally: Record<string, number> }

function answerKey(answerType: string, value: string | number): string {
  return JSON.stringify(
    answerType === 'SCALE' || answerType === 'RATING'
      ? { value: Number(value) }
      : { choice: String(value) },
  )
}

/** One-line public results teaser for River cards. */
export function formatPollResultsSummary(input: {
  sampleSize: number
  answerType?: string | null
  options?: TallyOption[] | null
  questions?: QuestionAggregate[] | null
  pollQuestionId?: string | null
}): string | null {
  const { sampleSize } = input
  if (sampleSize <= 0) return null

  const questionId = input.pollQuestionId
  const aggregate = questionId && Array.isArray(input.questions)
    ? input.questions.find((q) => q.pollQuestionId === questionId)
    : Array.isArray(input.questions)
      ? input.questions[0]
      : null

  const options = input.options ?? []
  const answerType = input.answerType ?? 'SINGLE_CHOICE'

  if (aggregate && options.length > 0) {
    const ranked = options
      .map((option) => {
        const count = aggregate.tally[answerKey(answerType, option.value)] ?? 0
        return { label: option.label, count, percent: Math.round((count / sampleSize) * 100) }
      })
      .sort((a, b) => b.count - a.count)

    const top = ranked[0]
    if (top && top.count > 0) {
      const runner = ranked[1]
      if (runner && runner.count > 0 && ranked.length === 2) {
        return `${top.label} ${top.percent}% · ${runner.label} ${runner.percent}% · ${sampleSize} ${sampleSize === 1 ? 'response' : 'responses'}`
      }
      return `${top.label} leading at ${top.percent}% · ${sampleSize} ${sampleSize === 1 ? 'response' : 'responses'}`
    }
  }

  return `${sampleSize} completed ${sampleSize === 1 ? 'response' : 'responses'}`
}
