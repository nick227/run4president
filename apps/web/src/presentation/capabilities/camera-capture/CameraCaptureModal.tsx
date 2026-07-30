import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Check, Settings2, X } from 'lucide-react'
import { CaptureSurface } from '@/presentation/surfaces/capture/CaptureSurface'
import { DevicePickerSheet } from '@/presentation/capabilities/video-capture/DevicePickerSheet'
import { VideoCapturePanel } from '@/presentation/capabilities/video-capture/VideoCapturePanel'
import { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import { Button } from '@/presentation/ui/forms/Button'
import { cn } from '@/presentation/ui/cn'

export type CameraCaptureResult = {
  kind: 'image' | 'video'
  blob: Blob
  filename: string
  durationSeconds?: number
}

type Props = {
  open: boolean
  mode: 'photo' | 'video'
  onClose: () => void
  onCapture: (result: CameraCaptureResult) => void | Promise<void>
}

export function CameraCaptureModal({ open, mode, onClose, onCapture }: Props) {
  const session = useVideoCaptureSession({ includeAudio: mode === 'video' })
  const [showDevices, setShowDevices] = useState(false)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [useVideoAfterFinish, setUseVideoAfterFinish] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (!open) return
    setShowDevices(false)
    setPhoto(null)
    setUseVideoAfterFinish(false)
    setIsSubmitting(false)
    submittingRef.current = false
    void session.connectCamera()
    const priorOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submittingRef.current) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = priorOverflow
      void session.disconnectCamera()
    }
    // Opening owns one camera lifecycle. Session callbacks are intentionally
    // omitted so device/phase changes do not reconnect the stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode])

  useEffect(() => {
    return () => {
      if (photo?.url) URL.revokeObjectURL(photo.url)
    }
  }, [photo])

  useEffect(() => {
    if (!useVideoAfterFinish || !session.recordedBlob) return
    setUseVideoAfterFinish(false)
    void commitCapture({
      kind: 'video',
      blob: session.recordedBlob,
      filename: `camera-video-${Date.now()}.webm`,
      durationSeconds: Math.max(1, Math.ceil(session.elapsedSeconds)),
    })
    // commitCapture intentionally owns the async close/error lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    session.elapsedSeconds,
    session.recordedBlob,
    useVideoAfterFinish,
  ])

  if (!open) return null

  async function takePhoto() {
    try {
      const blob = await session.capturePhoto()
      setPhoto((current) => {
        if (current?.url) URL.revokeObjectURL(current.url)
        return { blob, url: URL.createObjectURL(blob) }
      })
    } catch {
      // The camera surface already communicates readiness/errors. A second
      // competing toast here would make the capture flow feel noisy.
    }
  }

  async function commitCapture(result: CameraCaptureResult) {
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      await onCapture(result)
      onClose()
    } catch {
      // The caller owns contextual error messaging. Keep the camera open so
      // the user can retry without losing their recording.
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  function usePhoto() {
    if (!photo) return
    void commitCapture({
      kind: 'image',
      blob: photo.blob,
      filename: `camera-photo-${Date.now()}.jpg`,
    })
  }

  function useVideo() {
    if (!session.recordedBlob && session.phase === 'paused') {
      setUseVideoAfterFinish(true)
      session.finishRecording()
      return
    }
    if (!session.recordedBlob) return
    void commitCapture({
      kind: 'video',
      blob: session.recordedBlob,
      filename: `camera-video-${Date.now()}.webm`,
      durationSeconds: Math.max(1, Math.ceil(session.elapsedSeconds)),
    })
  }

  const content = (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-capture-title"
        className="relative flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-background sm:max-h-[94dvh] sm:rounded-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h2 id="camera-capture-title" className="font-semibold">
              {mode === 'video' ? 'Record video' : 'Take photo'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {mode === 'video' ? 'Up to 30 seconds' : 'Frame your shot, then tap the shutter'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowDevices(true)
                void session.refreshDevices()
              }}
              aria-label="Choose camera and microphone"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button type="button" variant="ghost" size="icon" disabled={isSubmitting} onClick={onClose} aria-label="Close camera">
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-black p-3 sm:p-4">
          {mode === 'video' ? (
            <VideoCapturePanel session={session} enabled layout="modal" />
          ) : (
            <div className="space-y-3">
              <CaptureSurface
                layout="modal"
                config={{ kind: 'image', title: 'Camera', maxDurationSeconds: 0 }}
                phase={photo ? 'review' : session.phase}
                progress={0}
                elapsedSeconds={0}
                errorMessage={session.errorMessage}
                stage={
                  photo ? (
                    <img src={photo.url} alt="Captured photo preview" className="h-full w-full object-cover" />
                  ) : (
                    <video
                      ref={session.videoRef}
                      className={cn('h-full w-full object-cover', session.mirrored && '-scale-x-100')}
                      playsInline
                      muted
                      autoPlay
                    />
                  )
                }
                bottomChrome={
                  !photo ? (
                    <button
                      type="button"
                      onClick={() => void takePhoto()}
                      disabled={session.phase !== 'ready'}
                      className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/25 transition-transform active:scale-95 disabled:opacity-40"
                      aria-label="Take photo"
                    >
                      <span className="h-16 w-16 rounded-full bg-white" />
                    </button>
                  ) : null
                }
              />
              <div className="flex items-center justify-between">
                {!photo ? (
                  <Button type="button" variant="outline" className="text-white hover:bg-white/10 hover:text-white" onClick={() => void session.flipCamera()}>
                    Flip camera
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="text-white hover:bg-white/10 hover:text-white"
                    onClick={() => setPhoto(null)}
                  >
                    Retake
                  </Button>
                )}
                {session.errorMessage ? (
                  <Button type="button" variant="outline" className="border-white/30 text-white" onClick={() => void session.connectCamera()}>
                    Reconnect
                  </Button>
                ) : null}
              </div>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>Cancel</Button>
          {mode === 'video' ? (
            <Button
              type="button"
              loading={useVideoAfterFinish || isSubmitting}
              disabled={!session.recordedBlob && session.phase !== 'paused'}
              onClick={useVideo}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Use video
            </Button>
          ) : (
            <Button type="button" disabled={!photo} onClick={usePhoto}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Use photo
            </Button>
          )}
        </footer>

        <DevicePickerSheet
          open={showDevices}
          showAudio={mode === 'video'}
          devices={session.devices}
          videoDeviceId={session.videoDeviceId}
          audioDeviceId={session.audioDeviceId}
          onClose={() => setShowDevices(false)}
          onSelectVideo={(deviceId) => void session.selectVideoDevice(deviceId)}
          onSelectAudio={(deviceId) => void session.selectAudioDevice(deviceId)}
          onReconnect={() => void session.connectCamera()}
          onRefresh={() => void session.refreshDevices()}
        />
      </section>
    </div>
  )

  return createPortal(content, document.body)
}
