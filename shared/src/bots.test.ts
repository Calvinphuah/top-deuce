import { describe, expect, it } from 'vitest'
import { parseCard } from './cards'
import { chooseMove } from './bots'
import { applyMove, newGame, type BotLevel, type GameState } from './game'

const cards = (ids: string) => ids.split(' ').map(parseCard)

/** Seat 0 has just led a single; it's seat 1's turn. Opponents hold `otherCount` cards each. */
function followingSingle(lead: string, hand: string, otherCount = 8): GameState {
  const filler = (count: number) => Array.from({ length: count }, () => parseCard('3C'))
  return {
    id: 'test',
    seats: [0, 1, 2, 3].map((seat) => ({
      name: `Seat ${seat}`,
      isBot: seat !== 0,
      level: seat === 0 ? null : 'normal',
      hand: seat === 1 ? cards(hand) : filler(otherCount),
    })),
    turn: 1,
    lastPlay: { seat: 0, combo: { kind: 'single', cards: cards(lead), size: 1, key: 0 } },
    passesInRow: 0,
    passed: [],
    firstMove: false,
    winner: null,
    log: [],
  }
}

function withKey(state: GameState, key: number): GameState {
  return { ...state, lastPlay: { ...state.lastPlay!, combo: { ...state.lastPlay!.combo, key } } }
}

const SINGLE_5D = 5 * 4
const SINGLE_10D = 10 * 4

function playBotOnlyGame(seed: number, level: BotLevel): GameState {
  let state = newGame(`sim-${seed}`, seed, level)
  state = { ...state, seats: state.seats.map((seat) => ({ ...seat, isBot: true, level })) }
  for (let step = 0; step < 500 && state.winner === null; step++) {
    const result = applyMove(state, state.turn, chooseMove(state, state.turn))
    if (!result.ok) throw new Error(`Bot made an illegal move: ${result.error}`)
    state = result.state
  }
  return state
}

describe('chooseMove', () => {
  it.each(['easy', 'normal'] as const)(
    'lets %s bots finish 50 games with only legal moves',
    (level) => {
      for (let seed = 1; seed <= 50; seed++) {
        expect(playBotOnlyGame(seed, level).winner).not.toBeNull()
      }
    },
  )

  it('opens with the 3 of diamonds on the first move', () => {
    const game = newGame('g', 3, 'easy')
    const move = chooseMove(game, game.turn)
    expect(move.type === 'play' && move.cards.includes('3D')).toBe(true)
  })

  it('beats a low single with its lowest card, not its 2', () => {
    const state = withKey(followingSingle('5D', '6D 15S 9C 9H'), SINGLE_5D)
    expect(chooseMove(state, 1)).toEqual({ type: 'play', cards: ['6D'] })
  })

  it('passes rather than break a pair or spend a 2 while opponents have many cards', () => {
    const state = withKey(followingSingle('10D', '12C 12H 15S 4D'), SINGLE_10D)
    expect(chooseMove(state, 1)).toEqual({ type: 'pass' })
  })

  it('spends a 2 once an opponent is close to winning', () => {
    const state = withKey(followingSingle('10D', '12C 12H 15S 4D', 2), SINGLE_10D)
    const move = chooseMove(state, 1)
    expect(move.type).toBe('play')
  })
})
