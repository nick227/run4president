import { ApiError, useInlinePollVote, useMyPollResponse } from '@project/sdk'
import { toast } from 'sonner'
import { AnswerControl } from '@/presentation/capabilities/answer-control/AnswerControl'
import type { RiverItem } from '@/domain/entities/river-item/river-item.model'

type PollOption = { value: string | number; label: string; imageUrl?: string | null }
type PollAggregate = { pollQuestionId: string; tally: Record<string, number> }

function payloadOptions(value: unknown): PollOption[] {
  if (!Array.isArray(value)) return []
  return value.filter((option): option is PollOption => Boolean(option)
    && typeof option === 'object'
    && (typeof (option as PollOption).value === 'string' || typeof (option as PollOption).value === 'number')
    && typeof (option as PollOption).label === 'string')
}

function payloadAggregate(value: unknown, questionId: string): PollAggregate | null {
  if (!Array.isArray(value)) return null
  return value.find((entry): entry is PollAggregate => Boolean(entry)
    && typeof entry === 'object'
    && (entry as PollAggregate).pollQuestionId === questionId
    && Boolean((entry as PollAggregate).tally)) ?? null
}

function answerFor(answerType: string, value: string | number) {
  return answerType === 'SCALE' || answerType === 'RATING' ? { value: Number(value) } : { choice: String(value) }
}

export function InlinePollCard({ item }: { item: RiverItem }) {
  const payload = item.renderPayload
  const pollId = item.sourceEntityId
  const response = useMyPollResponse(pollId)
  const vote = useInlinePollVote(pollId)
  const questionId = typeof payload.pollQuestionId === 'string' ? payload.pollQuestionId : ''
  const answerType = typeof payload.answerType === 'string' ? payload.answerType : ''
  const wording = typeof payload.wording === 'string' ? payload.wording : undefined
  const options = payloadOptions(payload.options)
  const status = typeof payload.pollStatus === 'string' ? payload.pollStatus : ''
  const startAt = typeof payload.startAt === 'string' ? new Date(payload.startAt) : null
  const sampleSize = typeof payload.sampleSize === 'number' ? payload.sampleSize : 0
  const resultsVisible = payload.resultsVisible === true
  const aggregate = payloadAggregate(payload.questions, questionId)
  const cachedVote = payload.viewerVote && typeof payload.viewerVote === 'object' ? payload.viewerVote : null
  const completed = response.data?.data?.status === 'COMPLETED' || Boolean(cachedVote)
  const acceptingVotes = status === 'ACTIVE'
  const config = payload.config && typeof payload.config === 'object' ? payload.config as Record<string, unknown> : null
  const maxSelections = typeof config?.maxSelections === 'number' ? config.maxSelections : undefined

  if (!questionId || payload.inlineEligible !== true) return null

  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      {resultsVisible ? (
        <div className="space-y-2" aria-label={`${sampleSize} poll responses`}>
          {options.map((option) => {
            const count = aggregate?.tally[JSON.stringify(answerFor(answerType, option.value))] ?? 0
            const percent = sampleSize > 0 ? Math.round((count / sampleSize) * 100) : 0
            return (
              <div key={String(option.value)} className="space-y-1">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{option.label}</span>
                  <span className="text-muted-foreground">{percent}% · {count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
                </div>
              </div>
            )
          })}
          <p className="micro">{sampleSize} completed {sampleSize === 1 ? 'response' : 'responses'}</p>
        </div>
      ) : null}

      {completed ? (
        <p className="text-sm font-medium">Vote recorded{acceptingVotes ? '.' : ' · Poll closed.'}</p>
      ) : acceptingVotes ? (
        response.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading voting status…</p>
        ) : (
          <AnswerControl
            answerType={answerType}
            wording={wording}
            options={options.map((option) => ({ value: String(option.value), label: option.label, imageUrl: option.imageUrl }))}
            maxSelections={maxSelections}
            isSubmitting={vote.isPending || payload.viewerVotePending === true}
            submitLabel="Vote"
            onSubmit={async (valueJson) => {
              try {
                await vote.mutateAsync({ valueJson })
                toast.success('Vote recorded')
              } catch (error) {
                toast.error(error instanceof ApiError ? error.message : 'Could not record vote')
              }
            }}
          />
        )
      ) : status === 'SCHEDULED' ? (
        <p className="text-sm font-medium">
          Voting opens{startAt ? ` ${startAt.toLocaleString()}` : ' soon'}.
        </p>
      ) : (
        <p className="text-sm font-medium">This poll is closed.</p>
      )}
    </div>
  )
}
