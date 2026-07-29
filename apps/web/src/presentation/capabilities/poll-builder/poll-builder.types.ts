export type PollBuilderType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'RATING'

export type AnswerDraft = {
  key: string
  text: string
  file: File | null
  previewUrl: string | null
}

export function newAnswerDraft(): AnswerDraft {
  return { key: crypto.randomUUID(), text: '', file: null, previewUrl: null }
}
