import { describe, expect, it } from 'vitest'
import { cardValue, parseCard } from './cards'
import { legalMoves, type GameState, type Move } from './game'
import { bestBySimulation, type Policy } from './simulate'

const cards = (ids: string) => ids.split(' ').map(parseCard)

/** Seat 1 leads with `hand`; the others hold the cards in `others`, split evenly. */
function leading(hand: string, others: string): GameState {
  const hidden = cards(others)
  const each = hidden.length / 3
  let dealt = 0
  return {
    id: 'test',
    seats: [0, 1, 2, 3].map((seat) => {
      const seatHand = seat === 1 ? cards(hand) : hidden.slice(dealt, (dealt += each))
      return { name: `Seat ${seat}`, isBot: true, level: 'hard', hand: seatHand }
    }),
    turn: 1,
    lastPlay: null,
    passesInRow: 0,
    passed: [],
    firstMove: false,
    winner: null,
    log: [],
  }
}

/** Always plays its lowest single, or passes: weak on purpose, so simulation has to fix it. */
const lowestSingle: Policy = (state, seat) => {
  const singles = legalMoves(state, seat).filter(
    (move): move is Move & { type: 'play' } => move.type === 'play' && move.cards.length === 1,
  )
  if (singles.length === 0) return { type: 'pass' }
  const value = (move: Move & { type: 'play' }) => cardValue(parseCard(move.cards[0]!))
  return singles.sort((a, b) => value(a) - value(b))[0]!
}

describe('bestBySimulation', () => {
  it('finds the winning move the policy misses', () => {
    // Leading the 4 lets an ace through; leading the 2 first wins on the next turn.
    const state = leading('15S 4D', '14D 14C 14H')
    expect(lowestSingle(state, 1)).toEqual({ type: 'play', cards: ['4D'] })
    expect(bestBySimulation(state, 1, lowestSingle)).toEqual({ type: 'play', cards: ['15S'] })
  })

  it('gives the same move every time for the same position', () => {
    const state = leading('3D 5C 8H 12S 15D', '4D 6C 9H 11S 13D 14C 4H 6S 9D')
    const first = bestBySimulation(state, 1, lowestSingle)
    expect(bestBySimulation(state, 1, lowestSingle)).toEqual(first)
  })

  it('returns the only move when there is no choice', () => {
    const state = leading('4D', '14D 14C 14H')
    expect(bestBySimulation(state, 1, lowestSingle)).toEqual({ type: 'play', cards: ['4D'] })
  })
})
