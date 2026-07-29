import { useEffect, useId, useRef, useState } from 'react'
import { useCampaigns } from '@project/sdk'
import { X } from 'lucide-react'

export type OpponentChip = {
  id: string
  publicName: string
  handle?: string | null
}

type Props = {
  excludeCampaignId?: string | null
  selected: OpponentChip[]
  onChange: (next: OpponentChip[]) => void
  disabled?: boolean
}

function matchesQuery(c: OpponentChip, q: string) {
  const needle = q.trim().toLowerCase()
  if (!needle) return false
  return (
    c.publicName.toLowerCase().includes(needle)
    || (c.handle?.toLowerCase().includes(needle) ?? false)
  )
}

export function OpponentPicker({ excludeCampaignId, selected, onChange, disabled }: Props) {
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)

  const search = useCampaigns({
    status: 'ACTIVE',
    q: query.trim().length >= 1 ? query.trim() : undefined,
    enabled: query.trim().length >= 1,
  })

  const selectedIds = new Set(selected.map((s) => s.id))
  const suggestions = (search.data?.pages.flatMap((p) => p.data) ?? [])
    .filter((c) => c.id && c.id !== excludeCampaignId && !selectedIds.has(c.id))
    .map((c) => ({
      id: c.id!,
      publicName: c.publicName ?? c.handle ?? c.id!,
      handle: c.handle,
    }))
    .slice(0, 8)

  useEffect(() => {
    setHighlight(0)
  }, [query])

  function add(chip: OpponentChip) {
    if (selectedIds.has(chip.id)) return
    onChange([...selected, chip])
    setQuery('')
    setOpen(false)
    inputRef.current?.focus()
  }

  function remove(id: string) {
    onChange(selected.filter((s) => s.id !== id))
  }

  function tryCommitExact() {
    const q = query.trim()
    if (!q) return false
    const exact = suggestions.find(
      (s) =>
        s.publicName.toLowerCase() === q.toLowerCase()
        || s.handle?.toLowerCase() === q.toLowerCase(),
    )
    if (exact) {
      add(exact)
      return true
    }
    if (suggestions.length === 1 && matchesQuery(suggestions[0]!, q)) {
      add(suggestions[0]!)
      return true
    }
    return false
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (suggestions[highlight]) add(suggestions[highlight]!)
      else tryCommitExact()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setHighlight((h) => Math.min(h + 1, Math.max(suggestions.length - 1, 0)))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
      return
    }
    if (e.key === 'Backspace' && !query && selected.length > 0) {
      remove(selected[selected.length - 1]!.id)
      return
    }
    if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="space-y-2">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Opponents</span>
      <div
        className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5 focus-within:ring-1 focus-within:ring-primary"
        onClick={() => inputRef.current?.focus()}
      >
        {selected.map((chip) => (
          <span
            key={chip.id}
            className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-foreground"
          >
            {chip.publicName}
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation()
                remove(chip.id)
              }}
              className="rounded p-0.5 hover:bg-primary/20"
              aria-label={`Remove ${chip.publicName}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          disabled={disabled}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none"
          placeholder={selected.length ? 'Add another…' : 'Type a candidate name'}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // Delay so suggestion click can fire.
            window.setTimeout(() => setOpen(false), 150)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && query.trim().length >= 1 ? (
        <ul
          id={listId}
          role="listbox"
          className="max-h-48 overflow-y-auto rounded-md border border-border bg-background shadow-sm"
        >
          {search.isFetching && suggestions.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted-foreground">Searching…</li>
          ) : suggestions.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted-foreground">No matching candidates</li>
          ) : (
            suggestions.map((s, i) => (
              <li key={s.id} role="option" aria-selected={i === highlight}>
                <button
                  type="button"
                  className={`flex w-full flex-col items-start px-3 py-2 text-left text-sm ${
                    i === highlight ? 'bg-accent' : 'hover:bg-accent/50'
                  }`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => add(s)}
                  onMouseEnter={() => setHighlight(i)}
                >
                  <span className="font-medium">{s.publicName}</span>
                  {s.handle ? <span className="text-xs text-muted-foreground">@{s.handle}</span> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Type a name, then Enter or pick from the list. Invite one or more opponents.
      </p>
    </div>
  )
}
