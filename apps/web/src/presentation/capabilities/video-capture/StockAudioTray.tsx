import { STOCK_AUDIO_TRACKS } from '@/infrastructure/media/stock-audio'
import { cn } from '@/presentation/ui/cn'

type StockAudioTrayProps = {
  open: boolean
  selectedId: string
  onClose: () => void
  onSelect: (id: string) => void
}

export function StockAudioTray({ open, selectedId, onClose, onSelect }: StockAudioTrayProps) {
  if (!open) return null

  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/55 pointer-events-auto">
      <div className="w-full rounded-t-2xl bg-zinc-950 text-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[60dvh] overflow-y-auto">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold">Sounds</h2>
          <button type="button" className="text-sm text-white/70" onClick={onClose}>
            Done
          </button>
        </div>
        <ul className="space-y-2">
          {STOCK_AUDIO_TRACKS.map((track) => (
            <li key={track.id}>
              <button
                type="button"
                onClick={() => onSelect(track.id)}
                className={cn(
                  'w-full flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left border',
                  selectedId === track.id ? 'border-white bg-white/10' : 'border-white/10 bg-white/5',
                )}
              >
                <span>
                  <span className="block text-sm font-medium">{track.title}</span>
                  <span className="block text-xs text-white/50">{track.artist}</span>
                </span>
                <span className="text-xs text-white/40 tabular-nums">{track.durationSeconds}s</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
