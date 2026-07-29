import type { ReactNode } from 'react'

export function CollectionItem({ children }: { children: ReactNode }) {
  return <div className="border-b border-border last:border-b-0">{children}</div>
}
