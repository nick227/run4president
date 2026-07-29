import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/presentation/ui/cn'

/**
 * Inline entity noun — candidate, party, poll title, election title.
 * Use for named things with their own URL; never wrap a whole list row.
 */
export function NounLink({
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
        'font-medium text-primary underline-offset-2 transition-opacity active:opacity-70',
        'hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
        className,
      )}
    >
      {children}
    </Link>
  )
}
