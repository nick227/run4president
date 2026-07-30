import type { ReactNode } from 'react'

export type SessionLifecycle = 'waiting' | 'active' | 'interrupted' | 'completed' | 'archived'

export type SessionConfig = {
  title: string
  lifecycle: SessionLifecycle
  /** Small actions next to the title (e.g. Pause/Complete) — not a whole
   * control panel, just the couple of buttons that belong at page level. */
  headerAction?: ReactNode
  /** Renders below the timeline/composer — role-specific controls (e.g.
   * audience reactions, moderator tools). Not a side column; this is a
   * single-column surface. */
  footer?: ReactNode
  composer?: ReactNode
}

export type SessionSurfaceProps = {
  config: SessionConfig
  timeline: ReactNode
}
