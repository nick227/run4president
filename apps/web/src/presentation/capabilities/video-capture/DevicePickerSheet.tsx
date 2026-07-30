import type { MediaDeviceInfoLite } from '@/infrastructure/media/devices'
import { cn } from '@/presentation/ui/cn'

type DevicePickerSheetProps = {
  open: boolean
  showAudio?: boolean
  devices: MediaDeviceInfoLite[]
  videoDeviceId?: string
  audioDeviceId?: string
  onClose: () => void
  onSelectVideo: (deviceId: string) => void
  onSelectAudio: (deviceId: string) => void
  onReconnect: () => void
  onRefresh: () => void
}

export function DevicePickerSheet({
  open,
  showAudio = true,
  devices,
  videoDeviceId,
  audioDeviceId,
  onClose,
  onSelectVideo,
  onSelectAudio,
  onReconnect,
  onRefresh,
}: DevicePickerSheetProps) {
  if (!open) return null

  const cameras = devices.filter((d) => d.kind === 'videoinput')
  const mics = devices.filter((d) => d.kind === 'audioinput')

  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/55 pointer-events-auto">
      <div className="w-full rounded-t-2xl bg-zinc-950 text-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[70dvh] overflow-y-auto">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold">{showAudio ? 'Camera & mic' : 'Camera'}</h2>
          <button type="button" className="text-sm text-white/70" onClick={onClose}>
            Done
          </button>
        </div>

        <section className="space-y-2 mb-5">
          <p className="text-[11px] uppercase tracking-wide text-white/45">Cameras</p>
          {cameras.length === 0 ? (
            <p className="text-sm text-white/50">No cameras found. Allow access, then refresh.</p>
          ) : (
            cameras.map((device) => (
              <button
                key={device.deviceId}
                type="button"
                onClick={() => onSelectVideo(device.deviceId)}
                className={cn(
                  'w-full text-left rounded-lg px-3 py-2.5 text-sm border',
                  videoDeviceId === device.deviceId
                    ? 'border-white bg-white/10'
                    : 'border-white/10 bg-white/5',
                )}
              >
                {device.label}
              </button>
            ))
          )}
        </section>

        {showAudio ? (
          <section className="space-y-2 mb-5">
            <p className="text-[11px] uppercase tracking-wide text-white/45">Microphones</p>
            {mics.map((device) => (
              <button
                key={device.deviceId}
                type="button"
                onClick={() => onSelectAudio(device.deviceId)}
                className={cn(
                  'w-full text-left rounded-lg px-3 py-2.5 text-sm border',
                  audioDeviceId === device.deviceId
                    ? 'border-white bg-white/10'
                    : 'border-white/10 bg-white/5',
                )}
              >
                {device.label}
              </button>
            ))}
          </section>
        ) : null}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="flex-1 rounded-full border border-white/20 py-2.5 text-sm"
          >
            Refresh devices
          </button>
          <button
            type="button"
            onClick={onReconnect}
            className="flex-1 rounded-full bg-white text-black py-2.5 text-sm font-medium"
          >
            Reconnect
          </button>
        </div>
      </div>
    </div>
  )
}
