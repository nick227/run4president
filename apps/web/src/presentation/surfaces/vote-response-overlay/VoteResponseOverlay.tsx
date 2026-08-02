import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/presentation/ui/forms/Button'

type Props = {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  isSubmitting?: boolean
  onConfirm: () => void | Promise<void>
  onClose: () => void
}

/** Focused response shell: owns dismissal, confirmation and busy behavior. */
export function VoteResponseOverlay({ open, title, description, confirmLabel = 'Cast final ballot', isSubmitting, onConfirm, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const prior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prior
    }
  }, [open, isSubmitting, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-5" onMouseDown={(event) => event.target === event.currentTarget && !isSubmitting && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="vote-overlay-title" className="w-full max-w-md space-y-5 rounded-t-2xl bg-background p-5 shadow-xl sm:rounded-2xl">
        <div className="space-y-1">
          <h2 id="vote-overlay-title" className="h2">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        <p className="rounded-md border border-border bg-muted/40 p-3 text-sm">This ballot is final and cannot be revised.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button onClick={onConfirm} loading={isSubmitting}>{confirmLabel}</Button>
        </div>
      </section>
    </div>,
    document.body,
  )
}

