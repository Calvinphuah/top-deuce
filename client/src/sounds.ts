import { useEffect, useRef, useState } from 'react'
import type { PlayerView } from '@big-two/shared'
import { playKey } from './table/pile'

export type SoundName = 'card' | 'pass' | 'turn' | 'win' | 'lose'

const MUTED_KEY = 'topDeuce.muted'
/** Gap between two sounds from the same update, so they don't blur into one. */
const STAGGER_SECONDS = 0.18
// Quiet by design: sounds mark moments, with no music underneath.
const VOLUME = 0.45
/** The bots' moves are heard, but softer than your own. */
const QUIET_SCALE = 0.5

/** Which sounds an update from the server calls for, by comparing it with the view before it. */
export function soundsFor(previous: PlayerView | null, next: PlayerView): SoundName[] {
  // A new deal is silent: the cards appearing is signal enough.
  if (previous?.gameId !== next.gameId) return []
  const sounds: SoundName[] = []

  const played =
    next.lastPlay && (!previous.lastPlay || playKey(previous.lastPlay) !== playKey(next.lastPlay))
  if (played) sounds.push('card')
  if (next.passed.length > previous.passed.length) sounds.push('pass')

  if (next.winner !== null) {
    if (previous.winner === null) sounds.push(next.winner === next.seat ? 'win' : 'lose')
  } else if (next.turn === next.seat && previous.turn !== next.seat) {
    sounds.push('turn')
  }
  return sounds
}

/** Real card-table recordings. A sound with two takes alternates them so it never repeats exactly. */
const RECORDINGS: Partial<Record<SoundName, string[]>> = {
  card: ['card-1', 'card-2'],
  pass: ['pass'],
  turn: ['your-turn'],
}
let takes = 0

let context: AudioContext | null = null

/** One shared audio context for every sound. Null where audio isn't available. */
function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  return context
}

/** Decoded recordings, ready to play with no delay. Filled by `preloadSounds`. */
const buffers = new Map<string, AudioBuffer>()

/**
 * Downloads and decodes every recording once, so each sound starts the moment it's needed
 * instead of after a download. iPhones only allow audio after a tap, so the first tap also
 * wakes the audio up.
 */
export function preloadSounds() {
  const ctx = audio()
  if (!ctx) return
  const files = Object.values(RECORDINGS).flat()
  for (const file of files) {
    fetch(`/sounds/${file}.mp3`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(file, buffer))
      // A missing sound must never break the game; that sound just stays silent.
      .catch(() => {})
  }
  const wake = () => void ctx.resume()
  document.addEventListener('pointerdown', wake, { once: true })
  document.addEventListener('touchend', wake, { once: true })
}

function playRecording(ctx: AudioContext, files: string[], volume: number) {
  const buffer = buffers.get(files[takes++ % files.length]!)
  if (!buffer) return
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = buffer
  gain.gain.value = volume
  source.connect(gain).connect(ctx.destination)
  source.start()
}

/** One soft note: a gentle rise then a long fade, so it never clicks or beeps. */
function playNote(ctx: AudioContext, frequency: number, from: number, length: number) {
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.frequency.setValueAtTime(frequency, from)
  gain.gain.setValueAtTime(0.0001, from)
  gain.gain.exponentialRampToValueAtTime(0.055, from + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, from + length)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(from)
  oscillator.stop(from + length + 0.02)
}

// Winning and losing have no recording, so each is a few quiet notes: [pitch, start, length].
const TUNES: Partial<Record<SoundName, [number, number, number][]>> = {
  win: [
    [523, 0, 0.5],
    [659, 0.12, 0.5],
    [784, 0.24, 0.7],
  ],
  lose: [
    [330, 0, 0.4],
    [262, 0.18, 0.6],
  ],
}

/** Plays one of the game's sounds. `quiet` is for things the bots do. */
export function playSound(name: SoundName, quiet = false) {
  const ctx = audio()
  if (!ctx) return
  void ctx.resume()
  const recording = RECORDINGS[name]
  if (recording) {
    playRecording(ctx, recording, VOLUME * (quiet ? QUIET_SCALE : 1))
    return
  }
  for (const [frequency, at, length] of TUNES[name] ?? []) {
    playNote(ctx, frequency, ctx.currentTime + at, length)
  }
}

/** Whether the player has turned sound off. Remembered between visits. */
export function useMuted() {
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTED_KEY) === '1')
  function toggleMuted() {
    localStorage.setItem(MUTED_KEY, muted ? '0' : '1')
    setMuted(!muted)
  }
  return { muted, toggleMuted }
}

/** Plays the right sounds as the game changes. Audio is outside React, so this is an effect. */
export function useGameSounds(view: PlayerView | null, muted: boolean) {
  const previous = useRef<PlayerView | null>(null)

  useEffect(() => {
    if (!view) return
    const sounds = soundsFor(previous.current, view)
    previous.current = view
    if (muted) return
    const byBot = view.lastPlay?.seat !== view.seat
    const timers = sounds.map((sound, index) =>
      setTimeout(
        () => playSound(sound, sound === 'pass' || (sound === 'card' && byBot)),
        index * STAGGER_SECONDS * 1000,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [view, muted])
}
