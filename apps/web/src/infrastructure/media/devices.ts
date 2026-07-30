export type MediaDeviceInfoLite = {
  deviceId: string
  label: string
  kind: MediaDeviceKind
}

export async function listMediaDevices(): Promise<MediaDeviceInfoLite[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'videoinput' || d.kind === 'audioinput')
    .map((d, index) => ({
      deviceId: d.deviceId,
      label: d.label || `${d.kind === 'videoinput' ? 'Camera' : 'Mic'} ${index + 1}`,
      kind: d.kind,
    }))
}

export async function openCameraStream(opts: {
  videoDeviceId?: string
  audioDeviceId?: string
  facingMode?: 'user' | 'environment'
  includeAudio?: boolean
}): Promise<MediaStream> {
  const video: MediaTrackConstraints = opts.videoDeviceId
    ? { deviceId: { exact: opts.videoDeviceId }, width: { ideal: 1080 }, height: { ideal: 1920 } }
    : { facingMode: opts.facingMode ?? 'user', width: { ideal: 1080 }, height: { ideal: 1920 } }

  const audio: MediaTrackConstraints | boolean = opts.includeAudio === false
    ? false
    : opts.audioDeviceId
      ? { deviceId: { exact: opts.audioDeviceId }, echoCancellation: true, noiseSuppression: true }
      : true

  return navigator.mediaDevices.getUserMedia({ video, audio })
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function pickRecorderMimeType(): string | undefined {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ]
  if (typeof MediaRecorder === 'undefined') return undefined
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}
