import { BarChart3, Vote } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { usePollResults } from '@project/sdk'
import type { PollSummary } from '@/domain/entities/poll/poll.model'
import { formatPollResultsSummary, formatTakenAt } from '@/domain/entities/poll/poll.format'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import {
  usePollViewerStatus,
  type PollViewerStatus,
} from '@/presentation/capabilities/polls/PollViewerActions'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { DirectoryEyebrow } from '@/presentation/ui/layout/DirectoryEyebrow'
import { DirectoryThumbnail } from '@/presentation/ui/layout/DirectoryThumbnail'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { cn } from '@/presentation/ui/cn'
import { routePath } from '@/app/routing/routeManifest'

function resultQuestions(
  questions?: Array<{ pollQuestionId?: string; tally?: Record<string, unknown> }>,
) {
  return (questions ?? []).flatMap((question) => {
    if (!question.pollQuestionId || !question.tally) return []
    const tally = Object.fromEntries(
      Object.entries(question.tally).filter(
        (entry): entry is [string, number] => typeof entry[1] === 'number',
      ),
    )
    return [{ pollQuestionId: question.pollQuestionId, tally }]
  })
}

function statusTone(status: PollSummary['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'ACTIVE') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  if (status === 'CLOSED' || status === 'ARCHIVED') return 'muted'
  return 'default'
}

function OwnerNoun({ poll }: { poll: PollSummary }) {
  if (poll.ownerType === 'CAMPAIGN' && poll.ownerCampaignId) {
    return <CampaignNounLink campaignId={poll.ownerCampaignId} className="text-xs font-medium" />
  }
  if (poll.ownerType === 'PARTY' && poll.ownerPartyId) {
    return <PartyNounLink partyId={poll.ownerPartyId} className="text-xs font-medium" />
  }
  return <span>Platform</span>
}

function QuietLink({
  to,
  children,
  className,
}: {
  to: string
  children: ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      className={cn(
        'text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
        className,
      )}
    >
      {children}
    </Link>
  )
}

/** Secondary poll actions — subdued, River-footer tone. */
function PollQuietFooter({
  poll,
  viewer,
  summary,
}: {
  poll: PollSummary
  viewer: PollViewerStatus
  summary: string | null
}) {
  if (viewer.isLoading) {
    return <p className="directory-meta pt-1">Checking…</p>
  }

  return (
    <div className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 directory-meta">
      {viewer.completed ? (
        <>
          <span>
            {viewer.completedAt
              ? `Taken ${formatTakenAt(viewer.completedAt)}`
              : 'Already taken'}
          </span>
          <QuietLink to={viewer.myResponseHref}>View my answers</QuietLink>
          {viewer.canTake ? <QuietLink to={viewer.takeHref}>Retake</QuietLink> : null}
        </>
      ) : poll.status === 'SCHEDULED' ? (
        <span>Opens soon</span>
      ) : (
        <>
          <span>{summary ? 'Current public results' : 'Results follow poll policy'}</span>
          <QuietLink to={routePath('vote.poll', { pollId: poll.id })}>View poll</QuietLink>
        </>
      )}
    </div>
  )
}

export function PollDirectoryCard({ poll }: { poll: PollSummary }) {
  const results = usePollResults(poll.id)
  const viewer = usePollViewerStatus(poll.id, {
    allowRevision: poll.allowRevision,
    status: poll.status,
  })
  const firstQuestion = poll.questions.slice().sort((a, b) => a.order - b.order)[0]
  const result = results.data?.data
  const summary = result
    ? formatPollResultsSummary({
        sampleSize: result.sampleSize ?? 0,
        answerType: firstQuestion?.answerType,
        options: firstQuestion?.options,
        questions: resultQuestions(result.questions),
        pollQuestionId: firstQuestion?.id,
      })
    : null

  const showPrimaryTake = poll.status === 'ACTIVE' && !viewer.completed && !viewer.isLoading

  return (
    <article className="directory-row">
      <NounLink to={routePath('vote.poll', { pollId: poll.id })} className="shrink-0">
        <DirectoryThumbnail
          src={poll.thumbnailMediaUrl ? resolveMediaUrl(poll.thumbnailMediaUrl) : null}
          fallbackIcon={Vote}
        />
      </NounLink>

      <div className="directory-body">
        <DirectoryEyebrow
          owner={<OwnerNoun poll={poll} />}
          typeLabel="Poll"
          at={poll.startAt}
        />

        <div className="directory-header">
          <NounLink to={routePath('vote.poll', { pollId: poll.id })} className="directory-title font-semibold text-foreground">
            {poll.purpose ?? 'Untitled poll'}
          </NounLink>
          <Badge tone={statusTone(poll.status)} className="shrink-0">
            {humanizeEnumLabel(poll.status)}
          </Badge>
        </div>

        {poll.description ? (
          <p className="directory-description">{poll.description}</p>
        ) : null}

        <p className="directory-meta">
          {poll.questionCount} {poll.questionCount === 1 ? 'question' : 'questions'}
          <span aria-hidden="true"> · </span>
          {poll.allowRevision ? 'Retakes allowed' : 'One-time poll'}
        </p>

        {summary ? (
          <p className="flex items-start gap-1.5 pt-0.5 text-sm text-foreground">
            <BarChart3 size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{summary}</span>
          </p>
        ) : null}

        {showPrimaryTake ? (
          <div className="pt-2">
            <ActionLink
              to={viewer.takeHref}
              size="md"
              className="primary-action whitespace-nowrap"
            >
              <Vote size={16} aria-hidden="true" />
              {viewer.requiresSignIn ? 'Sign in to take poll' : 'Take poll'}
            </ActionLink>
          </div>
        ) : (
          <PollQuietFooter poll={poll} viewer={viewer} summary={summary} />
        )}
      </div>
    </article>
  )
}
