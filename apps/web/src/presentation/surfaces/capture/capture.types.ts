export type CapturePhase =
  | 'idle'
  | 'requesting_permission'
  | 'ready'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'review'
  | 'composing'
  | 'publishing'
  | 'complete'
  | 'error'

export type CaptureMediaKind = 'video' | 'audio' | 'image'

export type CaptureDeviceOption = {
  deviceId: string
  label: string
  kind: 'videoinput' | 'audioinput'
}

export type StockAudioTrack = {
  id: string
  title: string
  artist: string
  durationSeconds: number
  /** Optional URL; when absent, a procedural tone is used. */
  url?: string
}

export type CaptureConfig = {
  kind: CaptureMediaKind
  title: string
  maxDurationSeconds: number
  countdownSeconds?: number
}

export type CaptureLayout = 'embedded' | 'modal' | 'fullscreen'

export type CaptureSurfaceProps = {
  config: CaptureConfig
  phase: CapturePhase
  /** 0–1 progress toward max duration */
  progress: number
  elapsedSeconds: number
  stage: React.ReactNode
  layout?: CaptureLayout
  errorMessage?: string | null
  bottomChrome?: React.ReactNode
  overlay?: React.ReactNode
}
