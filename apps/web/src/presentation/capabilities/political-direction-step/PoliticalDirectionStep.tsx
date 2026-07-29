import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { AnswerControl } from '@/presentation/capabilities/answer-control/AnswerControl'
import {
  mapPoll,
  useMyPollResponseQuery,
  usePollBySlugQuery,
} from '@/application/queries/poll.queries'
import {
  useCompletePollResponseCommand,
  useStartPollResponseCommand,
  useSubmitPollAnswerCommand,
} from '@/application/commands/poll.commands'
import { POLITICAL_DIRECTION_POLL_SLUG } from '@/domain/entities/poll/standard-polls'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { Button } from '@/presentation/ui/forms/Button'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'

type Props = {
  onReadyChange?: (ready: boolean) => void
  deferred?: boolean
}

export type PoliticalDirectionStepHandle = {
  save: () => Promise<void>
}

/** Onboarding answers for the platform political-direction poll (PUBLIC on HQ). */
export const PoliticalDirectionStep = forwardRef<PoliticalDirectionStepHandle, Props>(
function PoliticalDirectionStep({ onReadyChange, deferred = false }, ref) {
  const pollQuery = usePollBySlugQuery(POLITICAL_DIRECTION_POLL_SLUG)
  const poll = pollQuery.data?.data ? mapPoll(pollQuery.data.data) : null
  const pollId = poll?.id ?? ''
  const myResponse = useMyPollResponseQuery(pollId)
  const startResponse = useStartPollResponseCommand(pollId)
  const responseId = myResponse.data?.data?.id
  const alreadyComplete = myResponse.data?.data?.status === 'COMPLETED'
  const submitAnswer = useSubmitPollAnswerCommand(pollId, responseId ?? '')
  const completeResponse = useCompletePollResponseCommand(pollId, responseId ?? '')

  const [answered, setAnswered] = useState<Record<string, boolean>>({})
  const [pendingAnswers, setPendingAnswers] = useState<Record<string, unknown>>({})
  const [completedLocally, setCompletedLocally] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [startAttempt, setStartAttempt] = useState(0)
  const startedRef = useRef(false)

  const questions = useMemo(
    () => (poll ? poll.questions.slice().sort((a, b) => a.order - b.order) : []),
    [poll],
  )

  const allAnswered = questions.length > 0 && questions.every((q) => answered[q.id])
  const ready =
    alreadyComplete ||
    completedLocally ||
    Boolean(pollQuery.error) ||
    (pollQuery.isSuccess && !poll)

  useEffect(() => {
    onReadyChange?.(ready || allAnswered)
  }, [ready, allAnswered, onReadyChange])

  useImperativeHandle(ref, () => ({
    save: async () => {
      const entries = Object.entries(pendingAnswers)
      if (!entries.length || alreadyComplete || completedLocally) return
      if (!responseId) throw new Error('Political direction is not ready to save')

      for (const [pollQuestionId, valueJson] of entries) {
        await submitAnswer.mutateAsync({
          pollQuestionId,
          valueJson,
          requestId: crypto.randomUUID(),
        })
      }

      const next = { ...answered }
      for (const [questionId] of entries) next[questionId] = true
      setAnswered(next)
      setPendingAnswers({})

      if (questions.every((question) => next[question.id])) {
        await completeResponse.mutateAsync()
        setCompletedLocally(true)
      }
    },
  }))

  useEffect(() => {
    if (!pollId || myResponse.isLoading || myResponse.data?.data || alreadyComplete) return
    if (startedRef.current || startResponse.isPending) return
    startedRef.current = true
    setStartError(null)
    startResponse.mutate(
      {},
      {
        onError: (err) => {
          startedRef.current = false
          setStartError(err instanceof ApiError ? err.message : 'Could not start poll')
        },
      },
    )
  }, [pollId, myResponse.isLoading, myResponse.data?.data, alreadyComplete, startResponse, startAttempt])

  if (pollQuery.isLoading || (pollId && myResponse.isLoading)) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (pollQuery.error || !poll) {
    return (
      <p className="text-sm text-muted-foreground">
        Political direction poll is unavailable right now. Continue and answer it later from Polls.
      </p>
    )
  }

  if (startError) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">{startError}</p>
        <Button
          variant="outline"
          onClick={() => {
            startedRef.current = false
            setStartError(null)
            setStartAttempt((n) => n + 1)
          }}
        >
          Retry
        </Button>
      </div>
    )
  }

  if (alreadyComplete || completedLocally) {
    return (
      <p className="text-sm text-muted-foreground">
        You&rsquo;ve shared your political direction. It will appear on your profile.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        These answers are public on your profile so voters can see your political
        direction at a glance.
      </p>
      {questions.map((q) => (
        <AnswerControl
          key={q.id}
          answerType={q.answerType}
          wording={q.wording}
          options={q.options ?? undefined}
          isSubmitting={submitAnswer.isPending || completeResponse.isPending}
          hideSubmit={deferred}
          onValueChange={
            deferred
              ? (valueJson) => {
                  setPendingAnswers((current) => ({ ...current, [q.id]: valueJson }))
                }
              : undefined
          }
          onSubmit={async (valueJson) => {
            if (!responseId) return
            try {
              await submitAnswer.mutateAsync({
                pollQuestionId: q.id,
                valueJson,
                requestId: crypto.randomUUID(),
              })
              const next = { ...answered, [q.id]: true }
              setAnswered(next)
              const done = questions.every((qq) => next[qq.id])
              if (done) {
                await completeResponse.mutateAsync()
                setCompletedLocally(true)
                toast.success('Political direction saved')
              }
            } catch (err) {
              toast.error(err instanceof ApiError ? err.message : 'Could not save answer')
            }
          }}
        />
      ))}
    </div>
  )
})
