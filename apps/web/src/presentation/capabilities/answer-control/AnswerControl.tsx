import { useEffect, useState } from 'react'
import { Button } from '@/presentation/ui/forms/Button'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { Input } from '@/presentation/ui/forms/Input'

type AnswerControlProps = {
  answerType?: string
  wording?: string
  options?: Array<{ value: string; label: string; imageUrl?: string | null }>
  maxSelections?: number
  onSubmit?: (valueJson: unknown) => Promise<void>
  onValueChange?: (valueJson: unknown) => void
  initialValue?: unknown
  isSubmitting?: boolean
  submitLabel?: string
  hideSubmit?: boolean
}

export function AnswerControl({
  answerType,
  wording,
  options,
  maxSelections,
  onSubmit,
  onValueChange,
  initialValue,
  isSubmitting,
  submitLabel = 'Save answer',
  hideSubmit = false,
}: AnswerControlProps) {
  const [text, setText] = useState('')
  const [choice, setChoice] = useState<string | null>(null)
  const [scale, setScale] = useState<number | null>(null)
  const [multiChoice, setMultiChoice] = useState<string[]>([])

  useEffect(() => {
    if (!initialValue || typeof initialValue !== 'object') return
    const value = initialValue as Record<string, unknown>
    if (typeof value.choice === 'string') setChoice(value.choice)
    if (Array.isArray(value.choice) && value.choice.every((item) => typeof item === 'string')) {
      setMultiChoice(value.choice)
    }
    if (typeof value.value === 'number') setScale(value.value)
    if (typeof value.text === 'string') setText(value.text)
  }, [initialValue])

  // A SINGLE_CHOICE/MULTIPLE_CHOICE question with no options is a
  // question-bank authoring error, not something the respondent should
  // route around by typing a raw value — that would defeat the
  // answer-type contract entirely.
  const isMisconfiguredChoice = (answerType === 'SINGLE_CHOICE' || answerType === 'MULTIPLE_CHOICE') && !options?.length
  const ratingMax = answerType === 'RATING' ? (options?.length || 5) : 5

  function toggleMultiChoice(value: string) {
    setMultiChoice((prev) => {
      const next = prev.includes(value)
        ? prev.filter((v) => v !== value)
        : maxSelections && prev.length >= maxSelections
          ? prev
          : [...prev, value]
      onValueChange?.({ choice: next })
      return next
    })
  }

  async function handleSubmit() {
    if (!onSubmit) return
    if (answerType === 'YES_NO') {
      if (!choice) return
      await onSubmit({ choice })
      return
    }
    if (answerType === 'SINGLE_CHOICE') {
      if (!choice) return
      await onSubmit({ choice })
      return
    }
    if (answerType === 'MULTIPLE_CHOICE') {
      if (multiChoice.length === 0) return
      await onSubmit({ choice: multiChoice })
      return
    }
    if (answerType === 'SCALE' || answerType === 'RATING') {
      if (scale == null) return
      await onSubmit({ value: scale })
      return
    }
    await onSubmit({ text })
  }

  const canSubmit = isMisconfiguredChoice
    ? false
    : answerType === 'YES_NO' || answerType === 'SINGLE_CHOICE'
      ? Boolean(choice)
      : answerType === 'MULTIPLE_CHOICE'
        ? multiChoice.length > 0
        : answerType === 'SCALE' || answerType === 'RATING'
          ? scale != null
          : Boolean(text.trim())

  return (
    <div className="space-y-3">
      {wording ? <p className="text-sm">{wording}</p> : null}

      {answerType === 'YES_NO' ? (
        <div className="grid grid-cols-2 gap-3" role="group" aria-label="Yes or no">
          {(['YES', 'NO'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="lg"
              variant={choice === value ? 'default' : 'outline'}
              aria-pressed={choice === value}
              onClick={() => {
                setChoice(value)
                onValueChange?.({ choice: value })
              }}
            >
              {value === 'YES' ? 'Yes' : 'No'}
            </Button>
          ))}
        </div>
      ) : answerType === 'SINGLE_CHOICE' ? (
        isMisconfiguredChoice ? (
          <p className="text-sm text-destructive" role="alert">
            This question is missing its answer options and can&rsquo;t be answered right now.
          </p>
        ) : (
          <div className="flex flex-col gap-3" role="group" aria-label="Choose one">
            {(options ?? []).map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="lg"
                variant={choice === opt.value ? 'default' : 'outline'}
                aria-pressed={choice === opt.value}
                className="h-auto justify-start gap-3 primary-action"
                onClick={() => {
                  setChoice(opt.value)
                  onValueChange?.({ choice: opt.value })
                }}
              >
                {opt.imageUrl ? (
                  <img src={opt.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
                ) : null}
                {opt.label}
              </Button>
            ))}
          </div>
        )
      ) : answerType === 'MULTIPLE_CHOICE' ? (
        isMisconfiguredChoice ? (
          <p className="text-sm text-destructive" role="alert">
            This question is missing its answer options and can&rsquo;t be answered right now.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-col gap-3" role="group" aria-label="Choose one or more">
              {(options ?? []).map((opt) => {
                const selected = multiChoice.includes(opt.value)
                const disabled = !selected && Boolean(maxSelections) && multiChoice.length >= (maxSelections ?? Infinity)
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    size="lg"
                    variant={selected ? 'default' : 'outline'}
                    aria-pressed={selected}
                    disabled={disabled}
                    className="h-auto justify-start gap-3 primary-action"
                    onClick={() => toggleMultiChoice(opt.value)}
                  >
                    {opt.imageUrl ? (
                      <img src={opt.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
                    ) : null}
                    {opt.label}
                  </Button>
                )
              })}
            </div>
            {maxSelections ? (
              <p className="micro">{multiChoice.length} / {maxSelections} selected</p>
            ) : null}
          </div>
        )
      ) : answerType === 'SCALE' || answerType === 'RATING' ? (
        <div className="grid grid-cols-5 gap-2" role="group" aria-label={`Rate from 1 to ${ratingMax}`}>
          {Array.from({ length: ratingMax }, (_, i) => i + 1).map((n) => (
            <Button
              key={n}
              type="button"
              size="lg"
              variant={scale === n ? 'default' : 'outline'}
              aria-pressed={scale === n}
              className="px-0"
              onClick={() => {
                setScale(n)
                onValueChange?.({ value: n })
              }}
            >
              {n}
            </Button>
          ))}
        </div>
      ) : answerType === 'LONG_TEXT' ? (
        <Textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onValueChange?.({ text: e.target.value })
          }}
          rows={2}
          voice
          placeholder="Write your answer"
        />
      ) : (
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onValueChange?.({ text: e.target.value })
          }}
          voice={false}
        />
      )}

      {hideSubmit || !onSubmit ? null : (
        <Button
          type="button"
          size="lg"
          className="primary-action"
          loading={isSubmitting}
          disabled={!canSubmit}
          onClick={handleSubmit}
        >
          {submitLabel}
        </Button>
      )}
    </div>
  )
}
