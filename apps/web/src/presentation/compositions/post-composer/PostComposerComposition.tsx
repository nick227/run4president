import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCreatePostCommand } from '@/application/commands/post.commands'
import {
  useRemoveMediaCommand,
  useUploadMediaCommand,
} from '@/application/commands/media.commands'
import { VideoCapturePanel } from '@/presentation/capabilities/video-capture/VideoCapturePanel'
import { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import { Button } from '@/presentation/ui/forms/Button'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { ApiError } from '@project/sdk'
import { toast } from 'sonner'

type ComposerKind = 'TEXT' | 'IMAGE' | 'VIDEO'
type PublishPhase = 'idle' | 'uploading' | 'processing' | 'publishing'

const MODES: Array<{ id: ComposerKind; label: string }> = [
  { id: 'TEXT', label: 'Text' },
  { id: 'IMAGE', label: 'Image' },
  { id: 'VIDEO', label: 'Video' },
]

async function imageDimensions(file: File) {
  if (!('createImageBitmap' in window)) return {}
  const bitmap = await createImageBitmap(file)
  const dimensions = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return dimensions
}

/**
 * One persisted command path for text, image, and captured-video posts.
 * Local object URLs are previews only; the published card always references
 * the durable Media record returned by the server.
 */
export function PostComposerComposition() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const createPost = useCreatePostCommand()
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()
  const videoSession = useVideoCaptureSession()

  const requestedMode = params.get('mode')?.toUpperCase()
  const [mode, setMode] = useState<ComposerKind>(
    requestedMode === 'IMAGE' || requestedMode === 'VIDEO' ? requestedMode : 'TEXT',
  )
  const [body, setBody] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [phase, setPhase] = useState<PublishPhase>('idle')

  useEffect(() => {
    if (mode === 'VIDEO' && videoSession.phase === 'idle') void videoSession.connectCamera()
  }, [mode, videoSession])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
    }
  }, [imagePreviewUrl])

  const returnPath = params.get('to') === 'profile' && campaignId ? `/campaigns/${campaignId}` : '/'
  const hasMedia =
    mode === 'TEXT' ||
    (mode === 'IMAGE' && Boolean(imageFile)) ||
    (mode === 'VIDEO' && Boolean(videoSession.recordedBlob))
  const busy = phase !== 'idle' || createPost.isPending || uploadMedia.isPending
  const canPost = Boolean(campaignId && body.trim() && hasMedia && !busy)

  function selectImage(file: File | null) {
    setImageFile(file)
    setImagePreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return file ? URL.createObjectURL(file) : null
    })
  }

  async function handlePublish() {
    if (!campaignId) {
      toast.error('Create and launch a campaign before posting.')
      navigate('/onboarding')
      return
    }
    if (!canPost) return

    let uploadedMediaId: string | null = null
    try {
      if (mode === 'IMAGE' && imageFile) {
        setPhase('uploading')
        const dimensions = await imageDimensions(imageFile)
        setPhase('processing')
        const uploaded = await uploadMedia.mutateAsync({
          kind: 'IMAGE',
          filename: imageFile.name,
          blob: imageFile,
          ...dimensions,
        })
        uploadedMediaId = uploaded.data?.id ?? null
      } else if (mode === 'VIDEO' && videoSession.recordedBlob) {
        setPhase('uploading')
        const uploaded = await uploadMedia.mutateAsync({
          kind: 'VIDEO',
          filename: `campaign-video-${Date.now()}.webm`,
          blob: videoSession.recordedBlob,
          durationSeconds: Math.max(1, Math.ceil(videoSession.elapsedSeconds)),
        })
        uploadedMediaId = uploaded.data?.id ?? null
      }

      if (mode !== 'TEXT' && !uploadedMediaId) {
        throw new Error('Media upload did not complete')
      }

      setPhase('publishing')
      videoSession.setPhase('publishing')
      await createPost.mutateAsync({
        campaignId,
        kind: mode,
        body: body.trim(),
        visibility: 'PUBLIC',
        mediaIds: uploadedMediaId ? [uploadedMediaId] : [],
      })
      toast.success('Posted to the River')
      navigate(returnPath)
    } catch (error) {
      if (uploadedMediaId) await removeMedia.mutateAsync(uploadedMediaId).catch(() => undefined)
      toast.error(error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Could not publish')
      setPhase('idle')
      if (mode === 'VIDEO' && videoSession.recordedBlob) videoSession.setPhase('review')
    }
  }

  const status =
    phase === 'uploading'
      ? 'Uploading media…'
      : phase === 'processing'
        ? 'Preparing media…'
        : phase === 'publishing'
          ? 'Publishing post…'
          : null

  return (
    <div className="space-y-6">
      <header className="page-header">
        <div className="min-w-0 space-y-1">
          <h1 className="h1">New post</h1>
          <p className="text-sm text-muted-foreground">
            Shared to the River and your campaign profile.
          </p>
        </div>
        <div className="page-header-actions">
          <Button type="button" variant="outline" className="primary-action" disabled={busy} onClick={() => navigate(returnPath)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="lg"
            className="primary-action"
            loading={busy}
            disabled={!canPost}
            onClick={() => void handlePublish()}
          >
            Post
          </Button>
        </div>
      </header>

      {!campaignId ? (
        <p className="text-sm text-muted-foreground">Finish campaign setup to publish.</p>
      ) : null}

      <SegmentedControl
        aria-label="Post type"
        value={mode}
        options={MODES}
        onChange={setMode}
      />

      {mode === 'IMAGE' ? (
        <div className="space-y-3">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={busy}
            onChange={(event) => selectImage(event.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
          {imagePreviewUrl ? (
            <img
              src={imagePreviewUrl}
              alt="Selected upload"
              className="max-h-72 w-full rounded-md object-cover"
            />
          ) : (
            <p className="text-sm text-muted-foreground">Choose an image up to 10 MB.</p>
          )}
        </div>
      ) : null}

      {mode === 'VIDEO' ? (
        <VideoCapturePanel session={videoSession} enabled={Boolean(campaignId) && !busy} />
      ) : null}

      <Textarea
        id="post-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={mode === 'TEXT' ? 8 : 3}
        maxLength={5000}
        placeholder={mode === 'TEXT' ? 'Share a campaign update…' : 'Add a caption…'}
        className="text-base leading-relaxed"
        disabled={busy}
      />

      {status ? <p className="text-sm text-muted-foreground" aria-live="polite">{status}</p> : null}
    </div>
  )
}
