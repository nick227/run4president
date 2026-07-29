import { Pause, Play, RotateCcw } from 'lucide-react'
import { cn } from '@/presentation/ui/cn'

type PreviewPlaybackBarProps = {
  playing: boolean
  onTogglePlay: () => void
  onReplay: () => void
  className?: string
}

/** Explicit preview controls so review mode feels intentional, not accidental. */
export function PreviewPlaybackBar({
  playing,
  onTogglePlay,
  onReplay,
  className,
}: PreviewPlaybackBarProps) {
  return (
    <div className={cn('flex items-center justify-center gap-3', className)}>
      <button
        type="button"
        onClick={onReplay}
        className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-2 text-xs text-white border border-white/15"
      >
        <RotateCcw size={14} />
        Replay
      </button>
      <button
        type="button"
        onClick={onTogglePlay}
        className="flex items-center gap-1.5 rounded-full bg-white text-black px-4 py-2 text-xs font-semibold"
      >
        {playing ? <Pause size={14} /> : <Play size={14} />}
        {playing ? 'Pause preview' : 'Play preview'}
      </button>
    </div>
  )
}
