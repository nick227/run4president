import type { ReactNode } from 'react'

export type SessionLifecycle = 'waiting' | 'active' | 'interrupted' | 'completed' | 'archived'

export type SessionConfig = {
  title: string
  lifecycle: SessionLifecycle
  sidebar?: ReactNode
  composer?: ReactNode
}

export type SessionSurfaceProps = {
  config: SessionConfig
  timeline: ReactNode
}
