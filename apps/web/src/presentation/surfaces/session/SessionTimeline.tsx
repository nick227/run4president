import type { ReactNode } from 'react'

export function SessionTimeline({ children }: { children: ReactNode }) {
  return <div className="flex h-[clamp(28rem,64vh,44rem)] min-h-0 flex-col gap-0">{children}</div>
}
