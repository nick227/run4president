import type { ReactNode } from 'react'
import type { CollectionVariant } from './collection.types'
import { cn } from '@/presentation/ui/cn'

export function CollectionItem({
  children,
  variant,
}: {
  children: ReactNode
  variant?: CollectionVariant
}) {
  return (
    <div
      className={cn(
        variant === 'river'
          ? 'border-b border-border/60 last:border-b-0'
          : 'border-b border-border last:border-b-0',
      )}
    >
      {children}
    </div>
  )
}
