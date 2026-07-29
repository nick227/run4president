import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError, getApiClient, throwApiError } from '@project/sdk'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildCreatePollFormConfig } from '@/presentation/entity-configs/poll/poll.create.form'
import type { CreatePollFormInput } from '@/domain/entities/poll/poll.schema'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCreatePollCommand } from '@/application/commands/poll.commands'
import { useRemoveMediaCommand, useUploadMediaCommand } from '@/application/commands/media.commands'
import { imageDimensions } from '@/presentation/capabilities/portrait-upload/PortraitUploadField'
import { PollAnswerEditor } from '@/presentation/capabilities/poll-builder/PollAnswerEditor'
import { PollBuilderPreview } from '@/presentation/capabilities/poll-builder/PollBuilderPreview'
import { newAnswerDraft, type PollBuilderType } from '@/presentation/capabilities/poll-builder/poll-builder.types'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { Input } from '@/presentation/ui/forms/Input'
import { Button } from '@/presentation/ui/forms/Button'
import { ImagePlus, ListChecks, Plus, X } from 'lucide-react'

const POLL_TYPE_OPTIONS: Array<{ id: PollBuilderType; label: string }> = [
  { id: 'SINGLE_CHOICE', label: 'Single choice' },
  { id: 'MULTIPLE_CHOICE', label: 'Multiple choice' },
  { id: 'RATING', label: 'Rating' },
]

export function PollCreateComposition() {
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const createPoll = useCreatePollCommand()
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()

  const [pollType, setPollType] = useState<PollBuilderType>('SINGLE_CHOICE')
  const [answers, setAnswers] = useState([newAnswerDraft(), newAnswerDraft()])
  const [maxSelections, setMaxSelections] = useState(2)
  const [ratingMax, setRatingMax] = useState<5 | 10>(5)
  const [visibility, setVisibility] = useState<'PUBLIC' | 'AUTHENTICATED'>('PUBLIC')
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null)
  const [formValues, setFormValues] = useState({ question: '', description: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const thumbnailInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl)
      answers.forEach((a) => a.previewUrl && URL.revokeObjectURL(a.previewUrl))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  function updateAnswer(key: string, patch: Partial<(typeof answers)[number]>) {
    setAnswers((prev) => prev.map((a) => (a.key === key ? { ...a, ...patch } : a)))
  }

  function addAnswer() {
    setAnswers((prev) => (prev.length >= 10 ? prev : [...prev, newAnswerDraft()]))
  }

  function removeAnswer(key: string) {
    setAnswers((prev) => {
      if (prev.length <= 2) return prev
      const next = prev.filter((a) => a.key !== key)
      setMaxSelections((current) => Math.min(current, next.length))
      return next
    })
  }

  function selectThumbnail(file: File | null) {
    if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl)
    setThumbnailFile(file)
    setThumbnailPreviewUrl(file ? URL.createObjectURL(file) : null)
  }

  async function onSubmit(data: CreatePollFormInput) {
    if (pollType !== 'RATING') {
      if (answers.length < 2 || answers.length > 10) {
        toast.error('A choice poll needs between 2 and 10 answers')
        return
      }
      const blank = answers.findIndex((a) => !a.text.trim() && !a.file)
      if (blank !== -1) {
        toast.error(`Answer ${blank + 1} needs text, an image, or both`)
        return
      }
      if (pollType === 'MULTIPLE_CHOICE' && (maxSelections < 1 || maxSelections > answers.length)) {
        toast.error(`Maximum selections must be between 1 and ${answers.length}`)
        return
      }
    }

    setIsSubmitting(true)
    const uploadedMediaIds: string[] = []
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

      const options = pollType === 'RATING'
        ? undefined
        : await Promise.all(answers.map(async (answer) => {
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

      const created = await createPoll.mutateAsync({
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaignId!,
        purpose: data.question,
        description: data.description || undefined,
        thumbnailMediaId,
        audience: visibility,
        questions: [{
          order: 0,
          config: pollType === 'MULTIPLE_CHOICE' ? { maxSelections } : undefined,
          newQuestion: {
            wording: data.question,
            answerType: pollType,
            options,
            ratingMax: pollType === 'RATING' ? ratingMax : undefined,
          },
        }],
      })
      const pollId = created.data!.id
      const { error: publishError, response: publishRes } = await getApiClient().POST(
        '/polls/{pollId}/publish',
        { params: { path: { pollId } } },
      )
      if (publishError) throwApiError(publishRes.status, publishError)
      toast.success('Poll published')
      navigate(`/polls/${pollId}`)
    } catch (err) {
      await Promise.all(uploadedMediaIds.map((id) => removeMedia.mutateAsync(id).catch(() => undefined)))
      toast.error(err instanceof ApiError ? err.message : 'Could not publish poll')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <FormSurface<CreatePollFormInput>
      config={buildCreatePollFormConfig()}
      isLoading={isSubmitting}
      onSubmit={onSubmit}
      onValuesChange={(values) => setFormValues({ question: values.question ?? '', description: values.description ?? '' })}
      footer={
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Poll type</h2>
            <SegmentedControl
              value={pollType}
              options={POLL_TYPE_OPTIONS}
              onChange={setPollType}
              aria-label="Poll type"
            />
          </section>

          {pollType === 'RATING' ? (
            <section className="space-y-3">
              <h2 className="text-sm font-medium">Scale</h2>
              <SegmentedControl
                value={ratingMax === 10 ? '10' : '5'}
                options={[{ id: '5', label: '1–5' }, { id: '10', label: '1–10' }]}
                onChange={(v) => setRatingMax(v === '10' ? 10 : 5)}
                aria-label="Rating scale"
              />
            </section>
          ) : (
            <section className="space-y-3">
              <h2 className="text-sm font-medium">Answers</h2>
              <div className="space-y-2">
                {answers.map((answer, index) => (
                  <PollAnswerEditor
                    key={answer.key}
                    answer={answer}
                    index={index}
                    canRemove={answers.length > 2}
                    disabled={isSubmitting}
                    onChange={(patch) => updateAnswer(answer.key, patch)}
                    onRemove={() => removeAnswer(answer.key)}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting || answers.length >= 10}
                onClick={addAnswer}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add answer
              </Button>

              {pollType === 'MULTIPLE_CHOICE' ? (
                <div className="flex flex-col gap-1.5 pt-2">
                  <label htmlFor="max-selections" className="text-sm font-medium">Maximum selections</label>
                  <Input
                    id="max-selections"
                    type="number"
                    min={1}
                    max={answers.length}
                    value={maxSelections}
                    disabled={isSubmitting}
                    onChange={(e) => setMaxSelections(Number(e.target.value) || 1)}
                    className="w-24"
                  />
                </div>
              ) : null}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-medium">Thumbnail</h2>
            <div className="flex items-center gap-4">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => thumbnailInputRef.current?.click()}
                className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-input-border bg-transparent hover:bg-accent disabled:opacity-50"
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
                onChange={(e) => selectThumbnail(e.target.files?.[0] ?? null)}
              />
              {thumbnailPreviewUrl ? (
                <Button type="button" variant="ghost" size="sm" disabled={isSubmitting} onClick={() => selectThumbnail(null)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  Remove
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Optional</p>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium">Visibility</h2>
            <SegmentedControl
              value={visibility}
              options={[{ id: 'PUBLIC', label: 'Public' }, { id: 'AUTHENTICATED', label: 'Logged-in users' }]}
              onChange={setVisibility}
              aria-label="Poll visibility"
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium">Preview</h2>
            <PollBuilderPreview
              question={formValues.question}
              description={formValues.description}
              thumbnailPreviewUrl={thumbnailPreviewUrl}
              pollType={pollType}
              answers={answers}
              ratingMax={ratingMax}
            />
          </section>
        </div>
      }
    />
  )
}
