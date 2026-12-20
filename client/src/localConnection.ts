import {
  applyMove,
  chooseMove,
  newGame,
  viewFor,
  type AckResult,
  type GameState,
  type Move,
  type PlayerView,
} from '@big-two/shared'
import type { GameConnection } from './connection'

const HUMAN_SEAT = 0
const GAME_KEY = 'topDeuce.game'
const OK: AckResult = { ok: true }

/** The part of localStorage this needs, so tests can pass a plain in-memory one. */
export type SimpleStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

interface LocalOptions {
  /** Pause before each bot move, so the player can follow the game. */
  botDelayMs?: number
  storage?: SimpleStorage
}

function loadGame(storage: SimpleStorage): GameState | null {
  try {
    const saved = storage.getItem(GAME_KEY)
    return saved ? (JSON.parse(saved) as GameState) : null
  } catch {
    // A damaged save is not worth an error: the player just starts a new game.
    storage.removeItem(GAME_KEY)
    return null
  }
}

/** A random seed for the deal. Not secret here: the whole game already lives in this browser. */
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 2 ** 31

/** A game id. Not crypto.randomUUID: browsers hide it on plain http pages, which broke Deal. */
const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16)).join('-')

/**
 * Runs the whole game in the browser, with no server: the same rules engine and bots the
 * server uses. The game is saved after every move, so a reload picks it back up.
 */
export function localConnection({
  botDelayMs = 800,
  storage = localStorage,
}: LocalOptions = {}): GameConnection {
  let state = loadGame(storage)
  let botTimer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<(view: PlayerView) => void>()

  function save(next: GameState) {
    state = next
    storage.setItem(GAME_KEY, JSON.stringify(next))
    const view = viewFor(next, HUMAN_SEAT)
    listeners.forEach((listener) => listener(view))
    scheduleBot()
  }

  /** Plays the next bot turn after a pause. Each bot move schedules the one after it. */
  function scheduleBot() {
    clearTimeout(botTimer)
    if (!state || state.winner !== null || state.turn === HUMAN_SEAT || listeners.size === 0) return
    botTimer = setTimeout(() => {
      if (!state) return
      const result = applyMove(state, state.turn, chooseMove(state, state.turn))
      // A bot can't make an illegal move unless the save was tampered with; drop that game.
      if (!result.ok) {
        state = null
        storage.removeItem(GAME_KEY)
        return
      }
      save(result.state)
    }, botDelayMs)
  }

  function move(next: Move): Promise<AckResult> {
    if (!state) return Promise.resolve({ ok: false, error: 'Game not found' })
    const result = applyMove(state, HUMAN_SEAT, next)
    if (!result.ok) return Promise.resolve(result)
    save(result.state)
    return Promise.resolve(OK)
  }

  return {
    subscribe(onState) {
      listeners.add(onState)
      if (state) onState(viewFor(state, HUMAN_SEAT))
      scheduleBot()
      return () => {
        listeners.delete(onState)
        if (listeners.size === 0) clearTimeout(botTimer)
      }
    },
    newGame(botLevel, seed) {
      save(newGame(randomId(), seed ?? randomSeed(), botLevel))
      return Promise.resolve(OK)
    },
    play: (cardIds) => move({ type: 'play', cards: cardIds }),
    pass: () => move({ type: 'pass' }),
  }
}
