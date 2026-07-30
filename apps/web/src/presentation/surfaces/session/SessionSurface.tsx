import { SessionTimeline } from './SessionTimeline'
import type { SessionLifecycle, SessionSurfaceProps } from './session.types'
import { Badge } from '@/presentation/ui/layout/Badge'

const LIFECYCLE_LABEL: Record<SessionLifecycle, string> = {
  waiting: 'Waiting to start',
  active: 'Live',
  interrupted: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
}

const LIFECYCLE_TONE: Record<SessionLifecycle, 'success' | 'warning' | 'muted' | 'default'> = {
  waiting: 'muted',
  active: 'success',
  interrupted: 'warning',
  completed: 'default',
  archived: 'muted',
}

/**
 * Focused live layout. It intentionally breaks out of the shell's narrow
 * record column so a debate reads as a primary studio surface, while the
 * timeline and composer share one continuous, bottom-anchored panel.
 */
export function SessionSurface({ config, timeline }: SessionSurfaceProps) {
  return (
    <div className="relative left-1/2 w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 space-y-4 md:w-[min(calc(100vw-16rem),56rem)]">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="h1 min-w-0 truncate">{config.title}</h1>
          <Badge tone={LIFECYCLE_TONE[config.lifecycle]}>{LIFECYCLE_LABEL[config.lifecycle]}</Badge>
        </div>
        {config.headerAction}
      </header>
      <section
        aria-label="Debate conversation"
        className="overflow-hidden rounded-xl border border-border bg-background"
      >
        <SessionTimeline>{timeline}</SessionTimeline>
        {config.composer ? <div className="border-t border-border">{config.composer}</div> : null}
      </section>
      {config.footer}
    </div>
  )
}
