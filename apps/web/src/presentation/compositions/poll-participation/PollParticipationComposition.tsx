import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { FlowSurface } from '@/presentation/surfaces/flow/FlowSurface'
import { buildPollParticipationFlowConfig } from '@/presentation/entity-configs/poll/poll.flow'
import { AnswerControl } from '@/presentation/capabilities/answer-control/AnswerControl'
import {
  mapPoll,
  useMyPollResponseQuery,
  usePollQuery,
} from '@/application/queries/poll.queries'
import {
  useCompletePollResponseCommand,
  useStartPollResponseCommand,
  useSubmitPollAnswerCommand,
} from '@/application/commands/poll.commands'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { PageSpinner } from '@/presentation/ui/feedback/Spinner'
import { Button } from '@/presentation/ui/forms/Button'
import { formatTakenAt } from '@/domain/entities/poll/poll.format'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'

export function PollParticipationComposition() {
  const { pollId } = useParams<{ pollId: string }>()
  const navigate = useNavigate()
  const pollQuery = usePollQuery(pollId!)
  const myResponse = useMyPollResponseQuery(pollId!)
  const startResponse = useStartPollResponseCommand(pollId!)
  const startedRef = useRef(false)

  const poll = pollQuery.data?.data ? mapPoll(pollQuery.data.data) : null
  const pollLabel = poll?.purpose ?? poll?.questions[0]?.wording ?? 'Poll'
  usePageBreadcrumbs([
    { label: 'Vote', to: '/vote' },
    { label: 'Polls', to: routePath('vote.polls') },
    { label: pollLabel, to: routePath('vote.poll', { pollId: pollId! }) },
    { label: 'Vote' },
  ])
  const existing = myResponse.data?.data ?? null
  const completedLocked = existing?.status === 'COMPLETED' && poll && !poll.allowRevision

  const responseId = existing?.id
  const submitAnswer = useSubmitPollAnswerCommand(pollId!, responseId ?? '')
  const completeResponse = useCompletePollResponseCommand(pollId!, responseId ?? '')

  const [stepId, setStepId] = useState<string | null>(null)
  const [answered, setAnswered] = useState<Record<string, boolean>>({})
  const [startError, setStartError] = useState<string | null>(null)
  const [startAttempt, setStartAttempt] = useState(0)

  useEffect(() => {
    if (!pollId || myResponse.isLoading || myResponse.data?.data) return
    if (!poll || poll.status !== 'ACTIVE') return
    if (startedRef.current || startResponse.isPending) return
    startedRef.current = true
    setStartError(null)
    startResponse.mutate(
      {},
      {
        onError: (err) => {
          startedRef.current = false
          setStartError(err instanceof ApiError ? err.message : 'Could not start poll response')
        },
      },
    )
  }, [pollId, poll, myResponse.isLoading, myResponse.data?.data, startResponse, startAttempt])

  const questions = useMemo(
    () => (poll ? poll.questions.slice().sort((a, b) => a.order - b.order) : []),
    [poll],
  )

  const questionSteps = questions.map((q) => ({
    id: q.id,
    title: `Question ${q.order + 1}`,
    canContinue: Boolean(answered[q.id]),
    content: (
      <AnswerControl
        key={q.id}
        answerType={q.answerType}
        wording={q.wording}
        options={q.options ?? undefined}
        maxSelections={q.config?.maxSelections}
        isSubmitting={submitAnswer.isPending}
        onSubmit={async (valueJson) => {
          if (!responseId) return
          try {
            await submitAnswer.mutateAsync({
              pollQuestionId: q.id,
              valueJson,
              requestId: crypto.randomUUID(),
            })
            setAnswered((prev) => ({ ...prev, [q.id]: true }))
            toast.success('Answer saved')
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Could not save answer')
          }
        }}
      />
    ),
  }))

  const flowConfig = buildPollParticipationFlowConfig({ questionSteps })

  useEffect(() => {
    if (!stepId && questionSteps[0]) setStepId(questionSteps[0].id)
  }, [stepId, questionSteps])

  if (pollQuery.isLoading || myResponse.isLoading) {
    return <PageSpinner />
  }

  if (completedLocked) {
    return <Navigate to={routePath('vote.poll.response', { pollId: pollId! })} replace />
  }

  if (existing?.status === 'COMPLETED' && poll?.allowRevision) {
    // Fall through into the editable flow, but surface prior completion.
  }

  if (!existing && poll?.status !== 'ACTIVE') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">This poll is not accepting answers.</p>
        <Link to={routePath('vote.poll', { pollId: pollId! })} className="text-sm text-primary hover:underline">
          Back to poll
        </Link>
      </div>
    )
  }

  if (!responseId && startResponse.isPending) {
    return <PageSpinner />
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

  if (!poll || !stepId || !responseId) {
    return <p className="text-muted-foreground">Poll not available.</p>
  }

  const index = questionSteps.findIndex((s) => s.id === stepId)
  const priorNote = existing?.status === 'COMPLETED' && existing.completedAt
    ? `You previously completed this on ${formatTakenAt(existing.completedAt)}. Revisions are allowed.`
    : null

  return (
    <div className="space-y-4">
      {priorNote ? <p className="text-sm text-muted-foreground">{priorNote}</p> : null}
      <FlowSurface
        config={flowConfig}
        currentStepId={stepId}
        isSubmitting={completeResponse.isPending}
        onBack={() => {
          if (index > 0) setStepId(questionSteps[index - 1]!.id)
        }}
        onContinue={() => {
          if (index < questionSteps.length - 1) setStepId(questionSteps[index + 1]!.id)
        }}
        onComplete={async () => {
          if (!responseId) return
          try {
            await completeResponse.mutateAsync()
            toast.success('Poll completed')
            navigate(routePath('vote.poll.response', { pollId: pollId! }))
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Could not complete poll')
          }
        }}
      />
    </div>
  )
}
