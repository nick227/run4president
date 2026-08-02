import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCreateDebateChallenge } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useUploadMediaCommand } from '@/application/commands/media.commands'
import { imageDimensions } from '@/presentation/capabilities/portrait-upload/PortraitUploadField'
import {
  OpponentPicker,
  type OpponentChip,
} from '@/presentation/capabilities/opponent-picker/OpponentPicker'
import { Button } from '@/presentation/ui/forms/Button'
import { ImagePlus, X } from 'lucide-react'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

const DURATIONS = [15, 30, 45, 60, 90, 120] as const

export function ChallengeCreateComposition() {
  usePageBreadcrumbs([{ label: 'Discover', to: '/discover' }, { label: 'Debates', to: '/discover/debates' }, { label: 'Start a debate' }])
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId
  const uploadMedia = useUploadMediaCommand()
  const createChallenge = useCreateDebateChallenge()

  const [opponents, setOpponents] = useState<OpponentChip[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [mode, setMode] = useState<'instant' | 'scheduled'>('instant')
  const [scheduledAt, setScheduledAt] = useState('')
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const thumbnailInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl) URL.revokeObjectURL(thumbnailPreviewUrl)
    }
  }, [thumbnailPreviewUrl])

  function selectThumbnail(file: File | null) {
    setThumbnailFile(file)
    setThumbnailPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return file ? URL.createObjectURL(file) : null
    })
    if (!file && thumbnailInputRef.current) thumbnailInputRef.current.value = ''
  }

  async function handleSubmit() {
    if (!opponents.length || !title.trim()) return
    setError(null)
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
        if (!thumbnailMediaId) throw new Error('Thumbnail upload failed')
      }

      const result = await createChallenge.mutateAsync({
        inviteeCampaignIds: opponents.map((o) => o.id),
        title: title.trim(),
        description: description.trim() || undefined,
        durationMinutes,
        ...(thumbnailMediaId ? { thumbnailMediaId } : {}),
        format: opponents.length > 1 ? 'GROUP' : 'ONE_ON_ONE',
        ...(mode === 'scheduled' && scheduledAt
          ? { proposedAt: new Date(scheduledAt).toISOString() }
          : {}),
      })
      const debateId = result.data?.debateId
      if (debateId) navigate(`/debates/${debateId}`)
      else if (result.data?.id) navigate(`/challenges/${result.data.id}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create debate')
    }
  }

  const busy = createChallenge.isPending || uploadMedia.isPending
  const canSubmit = Boolean(
    opponents.length
    && title.trim()
    && (mode === 'instant' || scheduledAt),
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Start a Debate</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Invite opponents by name, then start now or schedule.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}

      <section className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Thumbnail</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => thumbnailInputRef.current?.click()}
            className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-transparent hover:bg-accent disabled:opacity-50"
            aria-label={thumbnailPreviewUrl ? 'Change debate thumbnail' : 'Add debate thumbnail'}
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
            disabled={busy}
            onChange={(e) => selectThumbnail(e.target.files?.[0] ?? null)}
          />
          {thumbnailPreviewUrl ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => selectThumbnail(null)}>
              <X className="h-4 w-4" aria-hidden="true" />
              Remove
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Optional</p>
          )}
        </div>
      </section>

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</span>
        <input
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Climate and energy policy"
          maxLength={200}
          required
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Description</span>
        <textarea
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[80px]"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional framing for participants and audience"
          maxLength={2000}
        />
      </label>

      <div className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Length</span>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDurationMinutes(m)}
              className={`rounded-md px-3 py-1.5 text-sm ${
                durationMinutes === m
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-accent/50 text-muted-foreground hover:bg-accent'
              }`}
            >
              {m} min
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">When</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('instant')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              mode === 'instant' ? 'bg-primary text-primary-foreground' : 'bg-accent/50 text-muted-foreground'
            }`}
          >
            Start now
          </button>
          <button
            type="button"
            onClick={() => setMode('scheduled')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              mode === 'scheduled' ? 'bg-primary text-primary-foreground' : 'bg-accent/50 text-muted-foreground'
            }`}
          >
            Schedule
          </button>
        </div>
        {mode === 'scheduled' ? (
          <input
            type="datetime-local"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
          />
        ) : null}
      </div>

      <OpponentPicker
        excludeCampaignId={myCampaignId}
        selected={opponents}
        onChange={setOpponents}
        disabled={busy}
      />

      <Button onClick={handleSubmit} disabled={!canSubmit || busy} className="w-full">
        {busy
          ? 'Creating…'
          : mode === 'instant'
            ? 'Start debate & invite'
            : 'Schedule debate & invite'}
      </Button>
    </div>
  )
}
