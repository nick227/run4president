import type { StockAudioTrack } from '@/presentation/surfaces/capture/capture.types'

/** Curated stock beds for short clips — procedural playback when no URL. */
export const STOCK_AUDIO_TRACKS: StockAudioTrack[] = [
  { id: 'none', title: 'Original sound', artist: 'Your mic', durationSeconds: 30 },
  { id: 'pulse-civic', title: 'Civic Pulse', artist: 'RFP Stock', durationSeconds: 30 },
  { id: 'march-tempo', title: 'March Tempo', artist: 'RFP Stock', durationSeconds: 30 },
  { id: 'hope-lift', title: 'Hope Lift', artist: 'RFP Stock', durationSeconds: 30 },
  { id: 'debate-drive', title: 'Debate Drive', artist: 'RFP Stock', durationSeconds: 30 },
  { id: 'night-rally', title: 'Night Rally', artist: 'RFP Stock', durationSeconds: 30 },
]

type ToneProfile = { freqs: number[]; type: OscillatorType; bpm: number }

const TONE_PROFILES: Record<string, ToneProfile> = {
  'pulse-civic': { freqs: [220, 277, 330], type: 'triangle', bpm: 96 },
  'march-tempo': { freqs: [196, 247, 294], type: 'square', bpm: 112 },
  'hope-lift': { freqs: [262, 330, 392], type: 'sine', bpm: 88 },
  'debate-drive': { freqs: [185, 233, 311], type: 'sawtooth', bpm: 120 },
  'night-rally': { freqs: [147, 220, 294], type: 'triangle', bpm: 100 },
}

export function createStockAudioPlayer(trackId: string): {
  start: () => void
  stop: () => void
  pause: () => void
  resume: () => void
} {
  if (trackId === 'none' || typeof window === 'undefined') {
    return { start: () => undefined, stop: () => undefined, pause: () => undefined, resume: () => undefined }
  }

  const profile = TONE_PROFILES[trackId] ?? TONE_PROFILES['pulse-civic']!
  let ctx: AudioContext | null = null
  let nodes: OscillatorNode[] = []
  let gain: GainNode | null = null
  let interval: number | null = null
  let step = 0
  let paused = false

  function stop() {
    if (interval != null) window.clearInterval(interval)
    interval = null
    nodes.forEach((n) => {
      try {
        n.stop()
      } catch {
        /* already stopped */
      }
    })
    nodes = []
    void ctx?.close()
    ctx = null
    gain = null
    paused = false
  }

  function pulse() {
    if (!ctx || !gain || paused) return
    const osc = ctx.createOscillator()
    osc.type = profile.type
    osc.frequency.value = profile.freqs[step % profile.freqs.length]!
    const g = ctx.createGain()
    g.gain.value = 0.04
    osc.connect(g)
    g.connect(gain)
    osc.start()
    osc.stop(ctx.currentTime + 0.18)
    step += 1
  }

  function start() {
    stop()
    ctx = new AudioContext()
    gain = ctx.createGain()
    gain.gain.value = 1
    gain.connect(ctx.destination)
    const ms = Math.round(60000 / profile.bpm)
    pulse()
    interval = window.setInterval(pulse, ms)
  }

  function pause() {
    paused = true
    void ctx?.suspend()
  }

  function resume() {
    paused = false
    void ctx?.resume()
  }

  return { start, stop, pause, resume }
}
