import { cn } from '@/presentation/ui/cn'

type Option<T extends string> = { id: T; label: string }

/** Single-row segmented control — same pattern for type (and any future toggles). */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
}: {
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  'aria-label': string
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex w-full rounded-md border border-border p-1"
    >
      {options.map((option) => {
        const selected = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.id)}
            className={cn(
              'flex-1 min-h-11 rounded-md px-3 text-sm font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.98]',
              selected
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground active:bg-accent',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
