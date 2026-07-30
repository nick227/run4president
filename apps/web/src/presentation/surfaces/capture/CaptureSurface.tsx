import type { CaptureSurfaceProps } from './capture.types'
import { cn } from '@/presentation/ui/cn'

/** Minimal camera/preview stage — chrome stays outside in normal page controls. */
export function CaptureSurface({
  config: _config,
  phase,
  progress,
  stage,
  layout = 'embedded',
  errorMessage,
  bottomChrome,
  overlay,
}: CaptureSurfaceProps) {
  const fullscreen = layout === 'fullscreen'
  const modal = layout === 'modal'

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-black text-white',
        fullscreen
          ? 'fixed inset-0 z-50 h-[100dvh] w-full'
          : modal
            ? 'aspect-[9/16] max-h-[68dvh] w-full rounded-xl'
            : 'aspect-[9/16] w-full max-h-[280px] rounded-lg border border-border',
      )}
    >
      <div className="absolute inset-0">{stage}</div>

      {(phase === 'recording' || phase === 'paused') && (
        <div className="absolute inset-x-0 top-0 z-20 h-0.5 bg-white/15">
          <div
            className="h-full bg-white transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.min(100, progress * 100)}%` }}
          />
        </div>
      )}

      {errorMessage ? (
        <div className="absolute inset-x-2 top-2 z-30 rounded-md bg-destructive/90 px-2 py-1.5 text-xs">
          {errorMessage}
        </div>
      ) : null}

      {overlay}

      {bottomChrome ? (
        <div className="absolute inset-x-0 bottom-0 z-20 flex justify-center pb-3 pt-8 bg-gradient-to-t from-black/70 to-transparent">
          {bottomChrome}
        </div>
      ) : null}
    </div>
  )
}
