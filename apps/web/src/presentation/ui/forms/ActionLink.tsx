import { Link, type LinkProps } from 'react-router-dom'
import { buttonVariants } from '@/presentation/ui/forms/Button'
import { cn } from '@/presentation/ui/cn'
import type { VariantProps } from 'class-variance-authority'

type ActionLinkProps = LinkProps &
  VariantProps<typeof buttonVariants> & {
    className?: string
  }

/**
 * Navigational twin of Button — same color language and touch sizing.
 * Use for primary/secondary tasks that change route (Compose, Take poll,
 * View campaign). Do not use for inline prose references.
 */
export function ActionLink({
  className,
  variant = 'default',
  size = 'md',
  children,
  ...props
}: ActionLinkProps) {
  return (
    <Link className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {children}
    </Link>
  )
}
