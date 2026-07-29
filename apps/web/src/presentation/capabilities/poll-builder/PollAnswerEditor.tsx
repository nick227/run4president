import { useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Input } from '@/presentation/ui/forms/Input'
import { Button } from '@/presentation/ui/forms/Button'
import type { AnswerDraft } from './poll-builder.types'

type Props = {
  answer: AnswerDraft
  index: number
  canRemove: boolean
  disabled?: boolean
  onChange: (patch: Partial<AnswerDraft>) => void
  onRemove: () => void
}

export function PollAnswerEditor({ answer, index, canRemove, disabled, onChange, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  function selectFile(file: File | null) {
    if (answer.previewUrl) URL.revokeObjectURL(answer.previewUrl)
    onChange({ file, previewUrl: file ? URL.createObjectURL(file) : null })
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-input-border bg-transparent hover:bg-accent disabled:opacity-50"
        aria-label={answer.previewUrl ? `Change image for answer ${index + 1}` : `Add image for answer ${index + 1}`}
      >
        {answer.previewUrl ? (
          <img src={answer.previewUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
      />

      <Input
        value={answer.text}
        onChange={(e) => onChange({ text: e.target.value })}
        placeholder={`Answer ${index + 1}`}
        disabled={disabled}
        aria-label={`Answer ${index + 1} text`}
        className="flex-1"
      />

      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled || !canRemove}
        onClick={onRemove}
        aria-label={`Remove answer ${index + 1}`}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  )
}
