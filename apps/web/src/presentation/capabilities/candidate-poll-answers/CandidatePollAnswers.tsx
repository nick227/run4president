import { Link } from 'react-router-dom'
import { useCandidatePollResponsesQuery } from '@/application/queries/candidate.queries'
import { POLITICAL_DIRECTION_POLL_SLUG } from '@/domain/entities/poll/standard-polls'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { Button } from '@/presentation/ui/forms/Button'
import { ClipboardList } from 'lucide-react'

type AnswerOption = { value: string; label: string }

function formatAnswer(
  value: unknown,
  options?: AnswerOption[] | null,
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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

type PollResponseItem = {
  pollId: string
  pollSlug?: string | null
  pollPurpose?: string | null
  completedAt: string
  answers: Array<{
    pollQuestionId: string
    wording?: string | null
    answerType?: string | null
    options?: AnswerOption[] | null
    valueJson: unknown
  }>
}

function PollAnswerCard({
  response,
  featured,
}: {
  response: PollResponseItem
  featured?: boolean
}) {
  return (
    <div
      className={
        featured
          ? 'rounded-lg border-2 border-primary/30 bg-primary/5 p-4 space-y-3'
          : 'rounded-lg border p-3 space-y-2'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          {featured ? <p className="micro text-primary mb-1">Featured</p> : null}
          <p className={featured ? 'h2' : 'text-sm font-medium leading-snug'}>
            {featured ? 'Political direction' : (response.pollPurpose ?? 'Poll')}
          </p>
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          {formatDate(response.completedAt)}
        </span>
      </div>
      <ul className={featured ? 'space-y-3' : 'space-y-1.5'}>
        {response.answers.map((answer) => (
          <li key={answer.pollQuestionId} className={featured ? 'space-y-0.5' : 'text-sm'}>
            <span className={featured ? 'text-sm text-muted-foreground block' : 'text-muted-foreground'}>
              {answer.wording ?? 'Question'}
              {featured ? '' : ': '}
            </span>
            <span className={featured ? 'text-base font-semibold' : 'font-medium'}>
              {formatAnswer(answer.valueJson, answer.options)}
            </span>
          </li>
        ))}
      </ul>
      <Link
        to={`/polls/${response.pollId}`}
        className="inline-flex text-xs font-semibold text-primary hover:underline"
      >
        View poll
      </Link>
    </div>
  )
}

export function CandidatePollAnswers({ campaignId }: { campaignId: string }) {
  const responses = useCandidatePollResponsesQuery(campaignId)
  const items = (responses.data?.pages.flatMap((page) => page.data) ?? []) as PollResponseItem[]

  const featured = items.find((r) => r.pollSlug === POLITICAL_DIRECTION_POLL_SLUG)
  const rest = items.filter((r) => r.pollSlug !== POLITICAL_DIRECTION_POLL_SLUG)

  if (responses.isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  if (responses.error) {
    return <p className="text-sm text-destructive">Could not load poll answers.</p>
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No public poll answers yet"
        description="Answers to public polls will appear here once this candidate completes one."
      />
    )
  }

  return (
    <div className="space-y-4">
      {featured ? <PollAnswerCard response={featured} featured /> : null}
      {rest.map((response) => (
        <PollAnswerCard key={response.pollId} response={response} />
      ))}

      {responses.hasNextPage ? (
        <Button
          variant="ghost"
          className="w-full"
          loading={responses.isFetchingNextPage}
          onClick={() => responses.fetchNextPage()}
        >
          Load more
        </Button>
      ) : null}
    </div>
  )
}
