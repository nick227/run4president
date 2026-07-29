import { useState } from 'react'
import { Button } from '@/presentation/ui/forms/Button'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { Input } from '@/presentation/ui/forms/Input'

type AnswerControlProps = {
  answerType?: string
  wording?: string
  options?: Array<{ value: string; label: string }>
  onSubmit: (valueJson: unknown) => Promise<void>
  onValueChange?: (valueJson: unknown) => void
  isSubmitting?: boolean
  submitLabel?: string
  hideSubmit?: boolean
}

export function AnswerControl({
  answerType,
  wording,
  options,
  onSubmit,
  onValueChange,
  isSubmitting,
  submitLabel = 'Save answer',
  hideSubmit = false,
}: AnswerControlProps) {
  const [text, setText] = useState('')
  const [choice, setChoice] = useState<string | null>(null)
  const [scale, setScale] = useState<number | null>(null)

  // A SINGLE_CHOICE question with no options is a question-bank authoring
  // error, not something the respondent should route around by typing a
  // raw value — that would defeat the answer-type contract entirely.
  const isMisconfiguredSingleChoice = answerType === 'SINGLE_CHOICE' && !options?.length

  async function handleSubmit() {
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
    if (answerType === 'SCALE') {
      if (scale == null) return
      await onSubmit({ value: scale })
      return
    }
    await onSubmit({ text })
  }

  const canSubmit = isMisconfiguredSingleChoice
    ? false
    : answerType === 'YES_NO' || answerType === 'SINGLE_CHOICE'
      ? Boolean(choice)
      : answerType === 'SCALE'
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
        isMisconfiguredSingleChoice ? (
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
                className="justify-start primary-action"
                onClick={() => {
                  setChoice(opt.value)
                  onValueChange?.({ choice: opt.value })
                }}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        )
      ) : answerType === 'SCALE' ? (
        <div className="grid grid-cols-5 gap-2" role="group" aria-label="Rate from 1 to 5">
          {Array.from({ length: 5 }, (_, i) => i + 1).map((n) => (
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
          rows={4}
          voice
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

      {hideSubmit ? null : (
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
