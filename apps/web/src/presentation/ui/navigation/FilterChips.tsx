import { cn } from '@/presentation/ui/cn'

export type FilterChipOption<T extends string> = {
  label: string
  value?: T
}

type FilterChipsProps<T extends string> = {
  label: string
  options: readonly FilterChipOption<T>[]
  value?: T
  onChange: (value?: T) => void
}

export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: FilterChipsProps<T>) {
  return (
    <div className="flex flex-wrap gap-2" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value

        return (
          <button
            key={option.value ?? 'all'}
            type="button"
            className={cn('chip', selected && 'chip-active')}
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
