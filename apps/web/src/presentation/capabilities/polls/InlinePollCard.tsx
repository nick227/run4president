import { ApiError, useInlinePollVote, useMyPollResponse } from '@project/sdk'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { AnswerControl } from '@/presentation/capabilities/answer-control/AnswerControl'
import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { formatTakenAt } from '@/domain/entities/poll/poll.format'
import { routePath } from '@/app/routing/routeManifest'

type PollOption = { value: string | number; label: string; imageUrl?: string | null }

function payloadOptions(value: unknown): PollOption[] {
  if (!Array.isArray(value)) return []
  return value.filter((option): option is PollOption => Boolean(option)
    && typeof option === 'object'
    && (typeof (option as PollOption).value === 'string' || typeof (option as PollOption).value === 'number')
    && typeof (option as PollOption).label === 'string')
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
  const allowRevision = payload.allowRevision === true
  const cachedVote = payload.viewerVote && typeof payload.viewerVote === 'object' ? payload.viewerVote : null
  const myResponse = response.data?.data ?? null
  const completed = myResponse?.status === 'COMPLETED' || Boolean(cachedVote)
  const completedAt = typeof myResponse?.completedAt === 'string' ? myResponse.completedAt : null
  const acceptingVotes = status === 'ACTIVE' && (!completed || allowRevision)
  const config = payload.config && typeof payload.config === 'object' ? payload.config as Record<string, unknown> : null
  const maxSelections = typeof config?.maxSelections === 'number' ? config.maxSelections : undefined

  if (!questionId || payload.inlineEligible !== true) return null

  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      {completed && completedAt ? (
        <p className="text-sm text-muted-foreground">
          You answered on {formatTakenAt(completedAt)}
          {' · '}
          <Link to={routePath('vote.poll.response', { pollId })} className="font-medium text-primary hover:underline">
            View my answers
          </Link>
          {allowRevision && status === 'ACTIVE' ? (
            <>
              {' · '}
              <span className="text-muted-foreground">You can update your vote below</span>
            </>
          ) : null}
        </p>
      ) : completed ? (
        <p className="text-sm font-medium">
          Vote recorded{status === 'ACTIVE' ? '.' : ' · Poll closed.'}
          {' '}
          <Link to={routePath('vote.poll.response', { pollId })} className="font-medium text-primary hover:underline">
            View my answers
          </Link>
        </p>
      ) : null}

      {acceptingVotes ? (
        response.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading voting status…</p>
        ) : (
          <AnswerControl
            answerType={answerType}
            wording={wording}
            options={options.map((option) => ({ value: String(option.value), label: option.label, imageUrl: option.imageUrl }))}
            maxSelections={maxSelections}
            isSubmitting={vote.isPending || payload.viewerVotePending === true}
            submitLabel={completed && allowRevision ? 'Update vote' : 'Vote'}
            onSubmit={async (valueJson) => {
              try {
                await vote.mutateAsync({ valueJson })
                toast.success(completed && allowRevision ? 'Vote updated' : 'Vote recorded')
              } catch (error) {
                toast.error(error instanceof ApiError ? error.message : 'Could not record vote')
              }
            }}
          />
        )
      ) : !completed && status === 'SCHEDULED' ? (
        <p className="text-sm font-medium">
          Voting opens{startAt ? ` ${startAt.toLocaleString()}` : ' soon'}.
        </p>
      ) : !completed ? (
        <p className="text-sm font-medium">This poll is closed.</p>
      ) : null}
    </div>
  )
}
