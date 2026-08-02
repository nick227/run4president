import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useMyPollResponse } from '@project/sdk'
import { formatTakenAt } from '@/domain/entities/poll/poll.format'
import { cn } from '@/presentation/ui/cn'
import { routePath } from '@/app/routing/routeManifest'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'

export type PollViewerStatus = {
  isLoading: boolean
  completed: boolean
  completedAt: string | null
  allowRevision: boolean
  canTake: boolean
  requiresSignIn: boolean
  takeHref: string
  myResponseHref: string
}

export function usePollViewerStatus(
  pollId: string,
  opts: { allowRevision: boolean; status: string },
): PollViewerStatus {
  const me = useCurrentUserQuery()
  const authenticated = Boolean(me.data?.data)
  const myResponse = useMyPollResponse(pollId, authenticated)
  const response = myResponse.data?.data ?? null
  const completed = response?.status === 'COMPLETED'
  const completedAt = typeof response?.completedAt === 'string' ? response.completedAt : null
  const active = opts.status === 'ACTIVE'

  return {
    isLoading: me.isLoading || (authenticated && myResponse.isLoading),
    completed,
    completedAt,
    allowRevision: opts.allowRevision,
    canTake: active && (!completed || opts.allowRevision),
    requiresSignIn: !authenticated,
    takeHref: authenticated
      ? routePath('vote.poll.take', { pollId })
      : `/login?returnTo=${encodeURIComponent(routePath('vote.poll.take', { pollId }))}`,
    myResponseHref: routePath('vote.poll.response', { pollId }),
  }
}

function ActionTextLink({
  to,
  children,
  className,
  primary,
}: {
  to: string
  children: ReactNode
  className?: string
  primary?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn(
        'text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
        primary ? 'text-primary hover:underline' : 'text-muted-foreground hover:text-foreground',
        className,
      )}
    >
      {children}
    </Link>
  )
}

/** Compact CTA cluster for River footer / record header. */
export function PollViewerActions({
  viewer,
  className,
  linkClassName,
}: {
  viewer: PollViewerStatus
  className?: string
  linkClassName?: string
}) {
  if (viewer.isLoading) {
    return <span className={cn('text-xs text-muted-foreground', className)}>Checking…</span>
  }

  if (viewer.completed) {
    return (
      <span className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', className)}>
        <span className="text-muted-foreground">
          {viewer.completedAt ? `Taken ${formatTakenAt(viewer.completedAt)}` : 'Already taken'}
        </span>
        <ActionTextLink to={viewer.myResponseHref} className={linkClassName} primary>
          View my answers
        </ActionTextLink>
        {viewer.canTake ? (
          <ActionTextLink to={viewer.takeHref} className={linkClassName}>
            Retake
          </ActionTextLink>
        ) : null}
      </span>
    )
  }

  if (viewer.canTake) {
    return (
      <ActionTextLink to={viewer.takeHref} className={cn(linkClassName, className)} primary>
        {viewer.requiresSignIn ? 'Sign in to take poll' : 'Take poll'}
      </ActionTextLink>
    )
  }

  return (
    <ActionTextLink
      to={viewer.myResponseHref.replace(/\/my-response$/, '')}
      className={cn(linkClassName, className)}
    >
      View poll
    </ActionTextLink>
  )
}
