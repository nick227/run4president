import type { ReactNode } from 'react'

export function SessionTimeline({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 min-h-[16rem]">{children}</div>
}
