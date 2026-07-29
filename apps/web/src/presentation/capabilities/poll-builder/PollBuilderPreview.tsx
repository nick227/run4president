import { Button } from '@/presentation/ui/forms/Button'
import type { AnswerDraft, PollBuilderType } from './poll-builder.types'

type Props = {
  question: string
  description: string
  thumbnailPreviewUrl: string | null
  pollType: PollBuilderType
  answers: AnswerDraft[]
  ratingMax: 5 | 10
}

/** Read-only mirror of how AnswerControl will render this poll — not wired to onSubmit. */
export function PollBuilderPreview({ question, description, thumbnailPreviewUrl, pollType, answers, ratingMax }: Props) {
  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      {thumbnailPreviewUrl ? (
        <img src={thumbnailPreviewUrl} alt="" className="max-h-56 w-full rounded-md object-cover" />
      ) : null}
      <p className="text-base font-medium">{question.trim() || 'Your question'}</p>
      {description.trim() ? <p className="text-sm text-muted-foreground">{description}</p> : null}

      {pollType === 'RATING' ? (
        <div className="grid grid-cols-5 gap-2" aria-hidden="true">
          {Array.from({ length: ratingMax }, (_, i) => i + 1).map((n) => (
            <Button key={n} type="button" size="lg" variant="outline" disabled className="px-0">
              {n}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {answers.map((answer, index) => (
            <Button
              key={answer.key}
              type="button"
              size="lg"
              variant="outline"
              disabled
              className="h-auto justify-start gap-3 primary-action"
            >
              {answer.previewUrl ? (
                <img src={answer.previewUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
              ) : null}
              {answer.text.trim() || `Answer ${index + 1}`}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
