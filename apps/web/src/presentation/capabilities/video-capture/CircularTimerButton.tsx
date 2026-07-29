import { cn } from '@/presentation/ui/cn'

type CircularTimerButtonProps = {
  progress: number
  phase: 'ready' | 'countdown' | 'recording' | 'paused' | 'review'
  countdownValue?: number
  disabled?: boolean
  onPress: () => void
}

const SIZE = 84
const STROKE = 5
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** TikTok-style circular record control with progress ring. */
export function CircularTimerButton({
  progress,
  phase,
  countdownValue,
  disabled,
  onPress,
}: CircularTimerButtonProps) {
  const offset = CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, progress)))
  const recording = phase === 'recording' || phase === 'paused'

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      aria-label={
        phase === 'ready'
          ? 'Start recording'
          : phase === 'recording'
            ? 'Pause recording'
            : phase === 'paused'
              ? 'Resume recording'
              : phase === 'countdown'
                ? 'Recording starts soon'
                : 'Recording complete'
      }
      className="relative h-[84px] w-[84px] shrink-0 disabled:opacity-40"
    >
      <svg width={SIZE} height={SIZE} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={recording ? '#ff2d55' : 'white'}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={recording || phase === 'review' ? offset : CIRCUMFERENCE}
          className="transition-[stroke-dashoffset] duration-100"
        />
      </svg>

      <span
        className={cn(
          'absolute inset-[12px] flex items-center justify-center rounded-full border-2 border-white transition-all',
          phase === 'recording' && 'inset-[22px] rounded-md bg-[#ff2d55] border-transparent',
          phase === 'paused' && 'inset-[22px] rounded-md bg-white/90 border-transparent',
          phase === 'ready' && 'bg-white',
          phase === 'countdown' && 'bg-white/20',
          phase === 'review' && 'bg-white/15',
        )}
      >
        {phase === 'countdown' ? (
          <span className="text-2xl font-semibold tabular-nums">{countdownValue}</span>
        ) : phase === 'paused' ? (
          <span className="h-4 w-4 rounded-sm bg-[#ff2d55]" />
        ) : null}
      </span>
    </button>
  )
}
