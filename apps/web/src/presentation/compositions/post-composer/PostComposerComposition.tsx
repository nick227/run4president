import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { VideoCapturePanel } from '@/presentation/capabilities/video-capture/VideoCapturePanel'
import { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import {
  publishLocalPost,
  type LocalPostDestination,
  type LocalPostKind,
} from '@/application/state/localPosts'
import { STOCK_AUDIO_TRACKS } from '@/infrastructure/media/stock-audio'
import { Button } from '@/presentation/ui/forms/Button'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { toast } from 'sonner'

const MODES: Array<{ id: LocalPostKind; label: string }> = [
  { id: 'TEXT', label: 'Text' },
  { id: 'IMAGE', label: 'Image' },
  { id: 'VIDEO', label: 'Video' },
]

/**
 * Composer hierarchy (top → bottom):
 * 1. Toolbar: Cancel · destination · Post
 * 2. Type (segmented)
 * 3. Content (one primary block)
 * Destination is set by entry context (?to=); switch is a quiet text control.
 */
export function PostComposerComposition() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const videoSession = useVideoCaptureSession()

  const initialMode = (params.get('mode')?.toUpperCase() as LocalPostKind | null) ?? 'TEXT'
  const initialTo = (params.get('to') as LocalPostDestination | null) ?? 'profile'

  const [mode, setMode] = useState<LocalPostKind>(
    MODES.some((m) => m.id === initialMode) ? initialMode : 'TEXT',
  )
  const [destination, setDestination] = useState<LocalPostDestination>(
    initialTo === 'river' ? 'river' : 'profile',
  )
  const [body, setBody] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [stockAudioId, setStockAudioId] = useState('none')
  const [publishing, setPublishing] = useState(false)

  useEffect(() => {
    if (mode === 'VIDEO') void videoSession.connectCamera()
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const returnPath =
    destination === 'profile' && campaignId ? `/campaigns/${campaignId}` : '/'
  const destinationName = destination === 'river' ? 'River' : 'Profile'
  const otherDestination: LocalPostDestination = destination === 'river' ? 'profile' : 'river'
  const otherName = otherDestination === 'river' ? 'River' : 'Profile'

  const canPost =
    Boolean(campaignId) &&
    (mode === 'TEXT'
      ? body.trim().length > 0
      : mode === 'IMAGE'
        ? Boolean(imageUrl)
        : Boolean(videoSession.recordedBlob && videoSession.previewUrl))

  function onPickImage(file: File | null) {
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    if (!file) {
      setImageUrl(null)
      return
    }
    setImageUrl(URL.createObjectURL(file))
  }

  async function handlePublish() {
    if (!campaignId) {
      toast.error('Create a campaign before posting.')
      navigate('/onboarding')
      return
    }
    if (!canPost) return

    setPublishing(true)
    try {
      const previewBlob =
        mode === 'VIDEO'
          ? videoSession.recordedBlob!
          : mode === 'IMAGE' && imageUrl
            ? await fetch(imageUrl).then((r) => r.blob())
            : undefined

      publishLocalPost({
        campaignId,
        kind: mode,
        destination,
        body: body.trim() || (mode === 'VIDEO' ? 'New video' : mode === 'IMAGE' ? 'New image' : ''),
        previewBlob,
        stockAudioId: mode === 'VIDEO' ? stockAudioId : undefined,
      })

      toast.success(`Posted to ${destinationName}`)
      navigate(returnPath)
    } catch {
      toast.error('Could not publish')
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Toolbar */}
      <header className="page-header">
        <div className="min-w-0 space-y-1">
          <h1 className="h1">New post</h1>
          <p className="text-sm text-muted-foreground">
            To {destinationName}
            {' · '}
            <button
              type="button"
              className="min-h-11 inline-flex items-center font-medium text-primary active:opacity-80"
              onClick={() => setDestination(otherDestination)}
            >
              Switch to {otherName}
            </button>
          </p>
        </div>
        <div className="page-header-actions">
          <Button type="button" variant="outline" className="primary-action" onClick={() => navigate(returnPath)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="lg"
            className="primary-action"
            loading={publishing}
            disabled={!canPost}
            onClick={() => void handlePublish()}
          >
            Post
          </Button>
        </div>
      </header>

      {!campaignId ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Finish campaign setup to publish.</p>
          <ActionLink to="/onboarding" variant="outline" className="primary-action">
            Continue setup
          </ActionLink>
        </div>
      ) : null}

      {/* 2. Type */}
      <SegmentedControl
        aria-label="Post type"
        value={mode}
        options={MODES}
        onChange={setMode}
      />

      {/* 3. Content */}
      <div className="space-y-4">
        {mode === 'IMAGE' ? (
          <div className="space-y-3">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => onPickImage(e.target.files?.[0] ?? null)}
              className="block w-full text-sm"
            />
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Selected upload"
                className="max-h-56 w-full rounded object-cover"
              />
            ) : (
              <p className="text-sm text-muted-foreground">Choose an image to attach.</p>
            )}
          </div>
        ) : null}

        {mode === 'VIDEO' ? (
          <div className="space-y-3">
            <VideoCapturePanel session={videoSession} enabled={Boolean(campaignId)} />
            <select
              value={stockAudioId}
              onChange={(e) => setStockAudioId(e.target.value)}
              aria-label="Sound"
              className="w-full rounded border border-input-border bg-transparent px-3 py-2 text-sm"
            >
              {STOCK_AUDIO_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title} — {track.artist}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <Textarea
          id="post-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={mode === 'TEXT' ? 8 : 3}
          maxLength={5000}
          placeholder={mode === 'TEXT' ? 'Write your post…' : 'Add a caption…'}
          className="text-base leading-relaxed"
        />
      </div>
    </div>
  )
}
