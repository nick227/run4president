import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError, getApiClient, throwApiError } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCreatePollCommand } from '@/application/commands/poll.commands'
import { useRemoveMediaCommand, useUploadMediaCommand } from '@/application/commands/media.commands'
import { imageDimensions } from '@/presentation/capabilities/portrait-upload/PortraitUploadField'
import { PollAnswerEditor } from '@/presentation/capabilities/poll-builder/PollAnswerEditor'
import {
  newAnswerDraft,
  newQuestionDraft,
  type PollBuilderType,
  type PollQuestionDraft,
} from '@/presentation/capabilities/poll-builder/poll-builder.types'
import { AnswerControl } from '@/presentation/capabilities/answer-control/AnswerControl'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { Input } from '@/presentation/ui/forms/Input'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { Button } from '@/presentation/ui/forms/Button'
import { cn } from '@/presentation/ui/cn'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  ImagePlus,
  ListChecks,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'

const POLL_TYPE_OPTIONS: Array<{ id: PollBuilderType; label: string }> = [
  { id: 'SINGLE_CHOICE', label: 'Single choice' },
  { id: 'MULTIPLE_CHOICE', label: 'Multiple choice' },
  { id: 'RATING', label: 'Rating' },
  { id: 'LONG_TEXT', label: 'Text' },
]

function questionError(question: PollQuestionDraft, index: number) {
  const label = `Question ${index + 1}`
  if (!question.wording.trim()) return `${label} needs question text`
  if (question.wording.trim().length > 500) return `${label} must be 500 characters or fewer`
  if (question.type === 'RATING' || question.type === 'LONG_TEXT') return null
  if (question.answers.length < 2 || question.answers.length > 10) {
    return `${label} needs between 2 and 10 answers`
  }
  const blank = question.answers.findIndex((answer) => !answer.text.trim() && !answer.file)
  if (blank !== -1) return `${label}, answer ${blank + 1} needs text, an image, or both`
  if (
    question.type === 'MULTIPLE_CHOICE'
    && (question.maxSelections < 1 || question.maxSelections > question.answers.length)
  ) {
    return `${label}'s maximum selections must be between 1 and ${question.answers.length}`
  }
  return null
}

function tryOptions(question: PollQuestionDraft) {
  if (question.type === 'RATING') {
    return Array.from({ length: question.ratingMax }, (_, index) => ({
      value: String(index + 1),
      label: String(index + 1),
    }))
  }
  return question.answers.map((answer, index) => ({
    value: String(index),
    label: answer.text.trim() || `Answer ${index + 1}`,
    imageUrl: answer.previewUrl,
  }))
}

export function PollCreateComposition() {
  usePageBreadcrumbs([{ label: 'Vote', to: routePath('vote.index') }, { label: 'Polls', to: routePath('vote.polls') }, { label: 'Create poll' }])
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const createPoll = useCreatePollCommand()
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [questions, setQuestions] = useState<PollQuestionDraft[]>([newQuestionDraft()])
  const [activeQuestionKey, setActiveQuestionKey] = useState(() => questions[0]!.key)
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isTrying, setIsTrying] = useState(false)
  const [tryQuestionIndex, setTryQuestionIndex] = useState(0)
  const [tryAnswers, setTryAnswers] = useState<Record<string, unknown>>({})
  const thumbnailInputRef = useRef<HTMLInputElement>(null)
  const thumbnailUrlRef = useRef<string | null>(null)
  const questionsRef = useRef(questions)

  useEffect(() => {
    thumbnailUrlRef.current = thumbnailPreviewUrl
  }, [thumbnailPreviewUrl])

  useEffect(() => {
    questionsRef.current = questions
  }, [questions])

  useEffect(() => {
    return () => {
      if (thumbnailUrlRef.current) URL.revokeObjectURL(thumbnailUrlRef.current)
      questionsRef.current.forEach((question) => {
        question.answers.forEach((answer) => {
          if (answer.previewUrl) URL.revokeObjectURL(answer.previewUrl)
        })
      })
    }
  }, [])

  if (me.isLoading) return null

  if (!campaignId) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Launch a campaign first"
        description="Only campaigns can create polls right now."
      />
    )
  }

  const activeQuestionIndex = Math.max(0, questions.findIndex((question) => question.key === activeQuestionKey))
  const activeQuestion = questions[activeQuestionIndex]!

  function updateQuestion(key: string, patch: Partial<PollQuestionDraft>) {
    setQuestions((current) => current.map((question) => (
      question.key === key ? { ...question, ...patch } : question
    )))
  }

  function updateAnswer(key: string, answerKey: string, patch: Partial<PollQuestionDraft['answers'][number]>) {
    setQuestions((current) => current.map((question) => (
      question.key === key
        ? {
            ...question,
            answers: question.answers.map((answer) => (
              answer.key === answerKey ? { ...answer, ...patch } : answer
            )),
          }
        : question
    )))
  }

  function addAnswer() {
    if (activeQuestion.answers.length >= 10) return
    updateQuestion(activeQuestion.key, { answers: [...activeQuestion.answers, newAnswerDraft()] })
  }

  function removeAnswer(answerKey: string) {
    if (activeQuestion.answers.length <= 2) return
    const removed = activeQuestion.answers.find((answer) => answer.key === answerKey)
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl)
    const answers = activeQuestion.answers.filter((answer) => answer.key !== answerKey)
    updateQuestion(activeQuestion.key, {
      answers,
      maxSelections: Math.min(activeQuestion.maxSelections, answers.length),
    })
  }

  function addQuestion() {
    const question = newQuestionDraft()
    setQuestions((current) => [...current, question])
    setActiveQuestionKey(question.key)
  }

  function removeQuestion() {
    if (questions.length === 1) return
    activeQuestion.answers.forEach((answer) => {
      if (answer.previewUrl) URL.revokeObjectURL(answer.previewUrl)
    })
    const next = questions.filter((question) => question.key !== activeQuestion.key)
    setQuestions(next)
    setActiveQuestionKey(next[Math.min(activeQuestionIndex, next.length - 1)]!.key)
  }

  function selectThumbnail(file: File | null) {
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl)
    setThumbnailFile(file)
    setThumbnailPreviewUrl(file ? URL.createObjectURL(file) : null)
  }

  function validatePoll() {
    if (!title.trim()) return 'Poll title is required'
    if (title.trim().length > 500) return 'Poll title must be 500 characters or fewer'
    if (description.length > 300) return 'Description must be 300 characters or fewer'
    for (let index = 0; index < questions.length; index += 1) {
      const error = questionError(questions[index]!, index)
      if (error) {
        setActiveQuestionKey(questions[index]!.key)
        return error
      }
    }
    return null
  }

  function startTryPoll() {
    const error = validatePoll()
    if (error) {
      toast.error(error)
      return
    }
    setTryAnswers({})
    setTryQuestionIndex(0)
    setIsTrying(true)
  }

  async function onSubmit() {
    const validationError = validatePoll()
    if (validationError) {
      toast.error(validationError)
      return
    }

    setIsSubmitting(true)
    const uploadedMediaIds: string[] = []
    let pollWasCreated = false
    try {
      let thumbnailMediaId: string | undefined
      if (thumbnailFile) {
        const dimensions = await imageDimensions(thumbnailFile)
        const uploaded = await uploadMedia.mutateAsync({
          kind: 'IMAGE',
          filename: thumbnailFile.name,
          blob: thumbnailFile,
          ...dimensions,
        })
        thumbnailMediaId = uploaded.data?.id
        if (thumbnailMediaId) uploadedMediaIds.push(thumbnailMediaId)
      }

      const questionInputs = await Promise.all(questions.map(async (question, order) => {
        const options = question.type === 'SINGLE_CHOICE' || question.type === 'MULTIPLE_CHOICE'
          ? await Promise.all(question.answers.map(async (answer) => {
              let imageMediaId: string | undefined
              if (answer.file) {
                const dimensions = await imageDimensions(answer.file)
                const uploaded = await uploadMedia.mutateAsync({
                  kind: 'IMAGE',
                  filename: answer.file.name,
                  blob: answer.file,
                  ...dimensions,
                })
                imageMediaId = uploaded.data?.id
                if (imageMediaId) uploadedMediaIds.push(imageMediaId)
              }
              return { label: answer.text.trim() || undefined, imageMediaId }
            }))
          : undefined

        return {
          order,
          config: question.type === 'MULTIPLE_CHOICE'
            ? { maxSelections: question.maxSelections }
            : undefined,
          newQuestion: {
            wording: question.wording.trim(),
            answerType: question.type,
            options,
            ratingMax: question.type === 'RATING' ? question.ratingMax : undefined,
          },
        }
      }))

      const created = await createPoll.mutateAsync({
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaignId!,
        purpose: title.trim(),
        description: description.trim() || undefined,
        thumbnailMediaId,
        questions: questionInputs,
      })
      const pollId = created.data!.id
      pollWasCreated = true

      try {
        const { error: publishError, response: publishRes } = await getApiClient().POST(
          '/polls/{pollId}/publish',
          { params: { path: { pollId } } },
        )
        if (publishError) throwApiError(publishRes.status, publishError)
        toast.success('Poll published')
      } catch (err) {
        toast.error(
          (err instanceof ApiError ? err.message : 'Could not publish automatically')
            + ' — your poll was saved, publish it from its page.',
        )
      }
      navigate(routePath('vote.poll', { pollId }))
    } catch (err) {
      if (!pollWasCreated) {
        await Promise.all(uploadedMediaIds.map((id) => removeMedia.mutateAsync(id).catch(() => undefined)))
      }
      toast.error(err instanceof ApiError ? err.message : 'Could not create poll')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isTrying) {
    const question = questions[tryQuestionIndex]!
    const hasAnswer = tryAnswers[question.key] !== undefined
    const isLast = tryQuestionIndex === questions.length - 1

    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="micro">Trying poll · Question {tryQuestionIndex + 1} of {questions.length}</p>
            <h1 className="h1">{title.trim()}</h1>
            {description.trim() ? <p className="text-sm text-muted-foreground">{description.trim()}</p> : null}
          </div>
          <Button type="button" variant="outline" onClick={() => setIsTrying(false)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to editing
          </Button>
        </div>

        {thumbnailPreviewUrl ? (
          <img src={thumbnailPreviewUrl} alt="" className="max-h-56 w-full rounded-md object-cover" />
        ) : null}

        <div className="rounded-md border border-border p-4">
          <AnswerControl
            key={question.key}
            answerType={question.type}
            wording={question.wording}
            options={tryOptions(question)}
            maxSelections={question.type === 'MULTIPLE_CHOICE' ? question.maxSelections : undefined}
            hideSubmit
            initialValue={tryAnswers[question.key]}
            onValueChange={(value) => setTryAnswers((current) => ({ ...current, [question.key]: value }))}
            onSubmit={async () => undefined}
          />
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          {tryQuestionIndex > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setTryQuestionIndex((index) => index - 1)}
            >
              Back
            </Button>
          ) : null}
          <Button
            type="button"
            size="lg"
            className="flex-1"
            disabled={!hasAnswer}
            onClick={() => {
              if (isLast) {
                toast.success('Test complete — no answers were saved')
                setIsTrying(false)
              } else {
                setTryQuestionIndex((index) => index + 1)
              }
            }}
          >
            {isLast ? 'Finish tryout' : 'Next question'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="h1">Create poll</h1>
        <p className="text-sm text-muted-foreground">Build one or more questions, then try the poll before publishing.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Thumbnail</h2>
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => thumbnailInputRef.current?.click()}
            className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-input-border bg-transparent hover:bg-accent disabled:opacity-50"
            aria-label={thumbnailPreviewUrl ? 'Change poll thumbnail' : 'Add poll thumbnail'}
          >
            {thumbnailPreviewUrl ? (
              <img src={thumbnailPreviewUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            )}
          </button>
          <input
            ref={thumbnailInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            disabled={isSubmitting}
            onChange={(event) => selectThumbnail(event.target.files?.[0] ?? null)}
          />
          {thumbnailPreviewUrl ? (
            <Button type="button" variant="ghost" size="sm" disabled={isSubmitting} onClick={() => selectThumbnail(null)}>
              <X className="h-4 w-4" aria-hidden="true" />
              Remove
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Optional poll cover image</p>
          )}
        </div>
      </section>

      <section className="grid gap-4">
        <div className="space-y-1.5">
          <label htmlFor="poll-title" className="text-sm font-medium">Poll title</label>
          <Input
            id="poll-title"
            value={title}
            maxLength={500}
            disabled={isSubmitting}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Give your poll a clear title"
            voice
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="poll-description" className="text-sm font-medium">Description</label>
          <Textarea
            id="poll-description"
            value={description}
            maxLength={300}
            rows={2}
            disabled={isSubmitting}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Optional short description"
            voice
          />
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Questions</h2>
            <span className="micro">{questions.length} total</span>
          </div>
          <div
            role="tablist"
            aria-label="Poll questions"
            className="flex gap-2 overflow-x-auto rounded-md border border-border p-2"
          >
            {questions.map((question, index) => {
              const selected = question.key === activeQuestion.key
              return (
                <button
                  key={question.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveQuestionKey(question.key)}
                  className={cn(
                    'min-h-11 min-w-11 rounded-md px-3 text-sm font-medium transition-colors',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {index + 1}
                  <span className="sr-only">
                    {question.wording.trim() ? `: ${question.wording.trim()}` : ' (untitled)'}
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={addQuestion}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-dashed border-input-border text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
              aria-label="Add question"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tabpanel"
          className="space-y-6 rounded-md border border-border p-4"
          aria-label={`Question ${activeQuestionIndex + 1}`}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium">Question {activeQuestionIndex + 1}</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSubmitting || questions.length === 1}
              onClick={removeQuestion}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove question
            </Button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`question-${activeQuestion.key}`} className="text-sm font-medium">Question text</label>
            <Input
              id={`question-${activeQuestion.key}`}
              value={activeQuestion.wording}
              maxLength={500}
              disabled={isSubmitting}
              onChange={(event) => updateQuestion(activeQuestion.key, { wording: event.target.value })}
              placeholder="What do you want to ask?"
              voice
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Poll type</h3>
            <SegmentedControl
              value={activeQuestion.type}
              options={POLL_TYPE_OPTIONS}
              onChange={(type) => updateQuestion(activeQuestion.key, { type })}
              aria-label={`Question ${activeQuestionIndex + 1} poll type`}
            />
          </div>

          {activeQuestion.type === 'RATING' ? (
            <div className="space-y-3">
              <h3 className="text-sm font-medium">Scale</h3>
              <SegmentedControl
                value={activeQuestion.ratingMax === 10 ? '10' : '5'}
                options={[{ id: '5', label: '1–5' }, { id: '10', label: '1–10' }]}
                onChange={(value) => updateQuestion(activeQuestion.key, { ratingMax: value === '10' ? 10 : 5 })}
                aria-label="Rating scale"
              />
            </div>
          ) : activeQuestion.type === 'LONG_TEXT' ? (
            <div className="space-y-1.5">
              <h3 className="text-sm font-medium">Answer</h3>
              <Textarea rows={2} disabled placeholder="Respondents will write their answer here" aria-label="Text answer example" />
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-medium">Answers</h3>
              <div className="space-y-2">
                {activeQuestion.answers.map((answer, index) => (
                  <PollAnswerEditor
                    key={answer.key}
                    answer={answer}
                    index={index}
                    canRemove={activeQuestion.answers.length > 2}
                    disabled={isSubmitting}
                    onChange={(patch) => updateAnswer(activeQuestion.key, answer.key, patch)}
                    onRemove={() => removeAnswer(answer.key)}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting || activeQuestion.answers.length >= 10}
                onClick={addAnswer}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add answer
              </Button>

              {activeQuestion.type === 'MULTIPLE_CHOICE' ? (
                <div className="flex flex-col gap-1.5 pt-2">
                  <label htmlFor={`max-selections-${activeQuestion.key}`} className="text-sm font-medium">
                    Maximum selections
                  </label>
                  <Input
                    id={`max-selections-${activeQuestion.key}`}
                    type="number"
                    min={1}
                    max={activeQuestion.answers.length}
                    value={activeQuestion.maxSelections}
                    disabled={isSubmitting}
                    onChange={(event) => updateQuestion(activeQuestion.key, {
                      maxSelections: Number(event.target.value) || 1,
                    })}
                    className="w-24"
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={activeQuestionIndex === 0}
            onClick={() => setActiveQuestionKey(questions[activeQuestionIndex - 1]!.key)}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </Button>
          {activeQuestionIndex < questions.length - 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveQuestionKey(questions[activeQuestionIndex + 1]!.key)}
            >
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={addQuestion}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add question
            </Button>
          )}
        </div>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row">
        <Button type="button" variant="outline" size="lg" disabled={isSubmitting} onClick={startTryPoll}>
          <Eye className="h-4 w-4" aria-hidden="true" />
          Try poll
        </Button>
        <Button
          type="button"
          size="lg"
          className="flex-1"
          loading={isSubmitting}
          onClick={onSubmit}
        >
          Publish poll
        </Button>
      </div>
    </div>
  )
}
