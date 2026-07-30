import { CaptureSurface } from '@/presentation/surfaces/capture/CaptureSurface'
import { CircularTimerButton } from '@/presentation/capabilities/video-capture/CircularTimerButton'
import type { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import type { CaptureLayout } from '@/presentation/surfaces/capture/capture.types'
import { Button } from '@/presentation/ui/forms/Button'
import { cn } from '@/presentation/ui/cn'

type Session = ReturnType<typeof useVideoCaptureSession>

type VideoCapturePanelProps = {
  session: Session
  enabled: boolean
  layout?: CaptureLayout
}

/** Camera stage + record button; only the current phase’s actions below. */
export function VideoCapturePanel({ session, enabled, layout = 'embedded' }: VideoCapturePanelProps) {
  const inPreview =
    session.phase === 'review' || session.phase === 'composing' || session.phase === 'publishing'

  const timerPhase =
    session.phase === 'countdown'
      ? 'countdown'
      : session.phase === 'recording'
        ? 'recording'
        : session.phase === 'paused'
          ? 'paused'
          : inPreview
            ? 'review'
            : 'ready'

  function handleRecordPress() {
    if (session.phase === 'ready') session.startCountdown()
    else if (session.phase === 'recording') session.pauseRecording()
    else if (session.phase === 'paused') session.resumeRecording()
  }

  return (
    <div className="space-y-3">
      <CaptureSurface
        layout={layout}
        config={{ kind: 'video', title: 'Camera', maxDurationSeconds: session.maxDurationSeconds }}
        phase={session.phase}
        progress={session.progress}
        elapsedSeconds={session.elapsedSeconds}
        errorMessage={session.errorMessage}
        stage={
          session.previewUrl && inPreview ? (
            <video
              src={session.previewUrl}
              className="h-full w-full object-cover"
              playsInline
              autoPlay
              loop
              controls
            />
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
        overlay={
          session.phase === 'countdown' ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
              <p className="text-5xl font-semibold tabular-nums">{session.countdownValue}</p>
            </div>
          ) : null
        }
        bottomChrome={
          !inPreview ? (
            <CircularTimerButton
              progress={session.progress}
              phase={timerPhase}
              countdownValue={session.countdownValue}
              disabled={
                !enabled ||
                session.phase === 'idle' ||
                session.phase === 'requesting_permission' ||
                session.phase === 'countdown'
              }
              onPress={handleRecordPress}
            />
          ) : null
        }
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs tabular-nums text-muted-foreground">
          {session.phase === 'recording' || session.phase === 'paused'
            ? `${session.elapsedSeconds.toFixed(1)}s / ${session.maxDurationSeconds}s`
            : inPreview
              ? 'Preview ready'
              : `${session.maxDurationSeconds}s max`}
        </p>
        <div className="flex gap-2">
          {!inPreview && session.phase !== 'recording' && session.phase !== 'paused' ? (
            <Button type="button" variant="outline" className='text-white' size="sm" onClick={() => void session.flipCamera()}>
              Flip
            </Button>
          ) : null}
          {(session.phase === 'recording' || session.phase === 'paused') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-white bg-white text-black hover:bg-white/90 hover:text-black"
              onClick={() => session.finishRecording()}
            >
              Preview
            </Button>
          )}
          {inPreview ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => void session.restart()}>
              Retake
            </Button>
          ) : null}
          {session.errorMessage ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void session.connectCamera()}>
              Reconnect
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
