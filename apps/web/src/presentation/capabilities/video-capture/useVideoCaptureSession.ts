import { useCallback, useEffect, useRef, useState } from 'react'
import {
  listMediaDevices,
  openCameraStream,
  pickRecorderMimeType,
  stopStream,
  type MediaDeviceInfoLite,
} from '@/infrastructure/media/devices'
import { createStockAudioPlayer } from '@/infrastructure/media/stock-audio'
import type { CapturePhase } from '@/presentation/surfaces/capture/capture.types'

const MAX_SECONDS = 30
const COUNTDOWN_SECONDS = 3

export function useVideoCaptureSession(options?: { includeAudio?: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const connectionAttemptRef = useRef(0)
  const connectionQueueRef = useRef<Promise<void>>(Promise.resolve())
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef<number | null>(null)
  const accumulatedMsRef = useRef(0)
  const tickRef = useRef<number | null>(null)
  const audioPlayerRef = useRef<ReturnType<typeof createStockAudioPlayer> | null>(null)

  const [phase, setPhase] = useState<CapturePhase>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfoLite[]>([])
  const [videoDeviceId, setVideoDeviceId] = useState<string | undefined>()
  const [audioDeviceId, setAudioDeviceId] = useState<string | undefined>()
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [countdownValue, setCountdownValue] = useState(COUNTDOWN_SECONDS)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [stockAudioId, setStockAudioId] = useState('none')
  const [mirrored, setMirrored] = useState(true)

  const progress = Math.min(1, elapsedSeconds / MAX_SECONDS)

  const refreshDevices = useCallback(async () => {
    const list = await listMediaDevices()
    setDevices(list)
    return list
  }, [])

  const attachStream = useCallback(async (stream: MediaStream) => {
    stopStream(streamRef.current)
    streamRef.current = stream
    if (videoRef.current) {
      videoRef.current.srcObject = stream
      videoRef.current.muted = true
      await videoRef.current.play().catch(() => undefined)
    }
  }, [])

  const connectCamera = useCallback(
    (opts?: { videoDeviceId?: string; audioDeviceId?: string; facingMode?: 'user' | 'environment' }) => {
      const attempt = ++connectionAttemptRef.current
      setPhase('requesting_permission')
      setErrorMessage(null)

      const task = connectionQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          if (attempt !== connectionAttemptRef.current) return
          stopStream(streamRef.current)
          streamRef.current = null

          let stream: MediaStream
          try {
            stream = await openCameraStream({
              videoDeviceId: opts?.videoDeviceId ?? videoDeviceId,
              audioDeviceId: opts?.audioDeviceId ?? audioDeviceId,
              facingMode: opts?.facingMode ?? facingMode,
              includeAudio: options?.includeAudio ?? true,
            })
          } catch (err) {
            if (attempt !== connectionAttemptRef.current) return
            setPhase('error')
            const message = err instanceof Error ? err.message : ''
            const cameraBusy =
              (err instanceof DOMException &&
                (err.name === 'NotReadableError' || err.name === 'AbortError')) ||
              /allocate video|videosource|device.*(?:busy|use)/i.test(message)
            setErrorMessage(
              cameraBusy
                ? 'Camera is busy. Close other camera apps, then reconnect.'
                : message || 'Camera permission denied or unavailable.',
            )
            return
          }

          if (attempt !== connectionAttemptRef.current) {
            stopStream(stream)
            return
          }
          await attachStream(stream)
          const list = await listMediaDevices()
          if (attempt !== connectionAttemptRef.current) {
            if (streamRef.current === stream) {
              stopStream(stream)
              streamRef.current = null
            }
            return
          }
          setDevices(list)
          setPhase('ready')
        })

      connectionQueueRef.current = task
      return task
    },
    [attachStream, audioDeviceId, facingMode, options?.includeAudio, videoDeviceId],
  )

  const clearTick = useCallback(() => {
    if (tickRef.current != null) {
      window.clearInterval(tickRef.current)
      tickRef.current = null
    }
  }, [])

  const stopAudio = useCallback(() => {
    audioPlayerRef.current?.stop()
    audioPlayerRef.current = null
  }, [])

  const finishRecording = useCallback(() => {
    clearTick()
    stopAudio()
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    startedAtRef.current = null
  }, [clearTick, stopAudio])

  const startTicker = useCallback(() => {
    clearTick()
    tickRef.current = window.setInterval(() => {
      if (startedAtRef.current == null) return
      const elapsed = (accumulatedMsRef.current + (Date.now() - startedAtRef.current)) / 1000
      setElapsedSeconds(elapsed)
      if (elapsed >= MAX_SECONDS) {
        finishRecording()
      }
    }, 50)
  }, [clearTick, finishRecording])

  const beginRecorder = useCallback(() => {
    const stream = streamRef.current
    if (!stream) return
    chunksRef.current = []
    const mimeType = pickRecorderMimeType()
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    recorderRef.current = recorder
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' })
      stopStream(streamRef.current)
      streamRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
      setRecordedBlob(blob)
      const url = URL.createObjectURL(blob)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
      setPhase('review')
    }
    accumulatedMsRef.current = 0
    startedAtRef.current = Date.now()
    setElapsedSeconds(0)
    recorder.start(200)
    stopAudio()
    const player = createStockAudioPlayer(stockAudioId)
    audioPlayerRef.current = player
    player.start()
    setPhase('recording')
    startTicker()
  }, [startTicker, stockAudioId, stopAudio])

  const startCountdown = useCallback(() => {
    if (!streamRef.current) return
    setPhase('countdown')
    setCountdownValue(COUNTDOWN_SECONDS)
    let remaining = COUNTDOWN_SECONDS
    const id = window.setInterval(() => {
      remaining -= 1
      setCountdownValue(remaining)
      if (remaining <= 0) {
        window.clearInterval(id)
        beginRecorder()
      }
    }, 1000)
  }, [beginRecorder])

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'recording') return
    if (typeof recorder.pause === 'function') {
      recorder.pause()
      if (startedAtRef.current != null) {
        accumulatedMsRef.current += Date.now() - startedAtRef.current
        startedAtRef.current = null
      }
      clearTick()
      audioPlayerRef.current?.pause()
      setPhase('paused')
    } else {
      finishRecording()
    }
  }, [clearTick, finishRecording])

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'paused') return
    recorder.resume()
    startedAtRef.current = Date.now()
    audioPlayerRef.current?.resume()
    setPhase('recording')
    startTicker()
  }, [startTicker])

  const restart = useCallback(async () => {
    clearTick()
    stopAudio()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.onstop = null
      recorderRef.current.stop()
    }
    recorderRef.current = null
    chunksRef.current = []
    accumulatedMsRef.current = 0
    startedAtRef.current = null
    setElapsedSeconds(0)
    setRecordedBlob(null)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    if (!streamRef.current) {
      await connectCamera()
    } else {
      setPhase('ready')
    }
  }, [clearTick, connectCamera, stopAudio])

  const disconnectCamera = useCallback(async () => {
    connectionAttemptRef.current += 1
    clearTick()
    stopAudio()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.onstop = null
      recorderRef.current.stop()
    }
    recorderRef.current = null
    chunksRef.current = []
    accumulatedMsRef.current = 0
    startedAtRef.current = null
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setElapsedSeconds(0)
    setRecordedBlob(null)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setPhase('idle')
  }, [clearTick, stopAudio])

  const capturePhoto = useCallback(async () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      throw new Error('Camera is not ready yet')
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Photo capture is unavailable')
    if (mirrored) {
      context.translate(canvas.width, 0)
      context.scale(-1, 1)
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error('Could not capture photo')),
        'image/jpeg',
        0.92,
      )
    })
  }, [mirrored])

  const flipCamera = useCallback(async () => {
    const next = facingMode === 'user' ? 'environment' : 'user'
    setFacingMode(next)
    setMirrored(next === 'user')
    setVideoDeviceId(undefined)
    await connectCamera({ facingMode: next, videoDeviceId: undefined })
  }, [connectCamera, facingMode])

  const selectVideoDevice = useCallback(
    async (deviceId: string) => {
      setVideoDeviceId(deviceId)
      await connectCamera({ videoDeviceId: deviceId })
    },
    [connectCamera],
  )

  const selectAudioDevice = useCallback(
    async (deviceId: string) => {
      setAudioDeviceId(deviceId)
      await connectCamera({ audioDeviceId: deviceId })
    },
    [connectCamera],
  )

  useEffect(() => {
    return () => {
      connectionAttemptRef.current += 1
      clearTick()
      stopAudio()
      stopStream(streamRef.current)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount cleanup only
  }, [])

  return {
    videoRef,
    phase,
    setPhase,
    errorMessage,
    devices,
    videoDeviceId,
    audioDeviceId,
    facingMode,
    mirrored,
    elapsedSeconds,
    progress,
    countdownValue,
    previewUrl,
    recordedBlob,
    stockAudioId,
    setStockAudioId,
    maxDurationSeconds: MAX_SECONDS,
    connectCamera,
    refreshDevices,
    startCountdown,
    pauseRecording,
    resumeRecording,
    finishRecording,
    restart,
    disconnectCamera,
    capturePhoto,
    flipCamera,
    selectVideoDevice,
    selectAudioDevice,
  }
}
