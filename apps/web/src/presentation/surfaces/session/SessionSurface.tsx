import { SessionTimeline } from './SessionTimeline'
import type { SessionSurfaceProps } from './session.types'

export function SessionSurface({ config, timeline }: SessionSurfaceProps) {
  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="h1">{config.title}</h1>
          <p className="micro">{config.lifecycle}</p>
        </div>
        {config.sidebar}
      </header>
      <SessionTimeline>{timeline}</SessionTimeline>
      {config.composer}
    </div>
  )
}
