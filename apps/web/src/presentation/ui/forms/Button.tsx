import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef } from 'react'
import { Spinner } from '@/presentation/ui/feedback/Spinner'
import { cn } from '@/presentation/ui/cn'

/**
 * Touch-first control language (08_DESIGN_SYSTEM — 44×44 min targets).
 * Primary actions use `default` + `md`/`lg`. Prefer ActionLink over raw
 * text links for anything that navigates as a task (compose, take poll).
 */
export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-md font-medium',
    'transition-[color,background-color,transform,box-shadow] duration-150',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-50',
    'active:scale-[0.98]',
  ].join(' '),
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:bg-primary/80',
        outline:
          'border border-input-border bg-transparent hover:bg-accent hover:text-accent-foreground active:bg-accent/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground active:bg-accent/80',
        destructive:
          'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 active:bg-destructive/80',
        link: 'text-primary underline-offset-4 hover:underline active:opacity-80 active:scale-100 min-h-0 h-auto px-0',
      },
      size: {
        /** Dense chrome only — not for primary CTAs. */
        sm: 'min-h-9 h-9 px-3 text-sm',
        /** Default touch-safe control (44px). */
        md: 'min-h-11 h-11 px-4 text-sm',
        /** Emphasized primary (vote, publish, take poll). */
        lg: 'min-h-12 h-12 px-6 text-base',
        icon: 'min-h-11 h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className, 'whitespace-nowrap')}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Spinner size="sm" /> : children}
    </button>
  ),
)
Button.displayName = 'Button'
