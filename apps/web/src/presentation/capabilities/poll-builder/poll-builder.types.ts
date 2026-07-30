export type PollBuilderType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'RATING' | 'LONG_TEXT'

export type AnswerDraft = {
  key: string
  text: string
  file: File | null
  previewUrl: string | null
}

export function newAnswerDraft(): AnswerDraft {
  return { key: crypto.randomUUID(), text: '', file: null, previewUrl: null }
}

export type PollQuestionDraft = {
  key: string
  wording: string
  type: PollBuilderType
  answers: AnswerDraft[]
  maxSelections: number
  ratingMax: 5 | 10
}

export function newQuestionDraft(): PollQuestionDraft {
  return {
    key: crypto.randomUUID(),
    wording: '',
    type: 'SINGLE_CHOICE',
    answers: [newAnswerDraft(), newAnswerDraft()],
    maxSelections: 2,
    ratingMax: 5,
  }
}
