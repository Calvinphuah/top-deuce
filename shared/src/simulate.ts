import { shuffle } from './cards'
import { applyMove, legalMoves, type GameState, type Move } from './game'

/** How many guessed deals of the hidden cards each candidate move is played out against. */
const SAMPLES = 12
/** More candidates than this made no difference in testing, only slower moves. */
const MAX_CANDIDATES = 6
/** A play-out that runs this long is stuck; it stops and counts as a loss. */
const MAX_PLAYOUT_MOVES = 300

export type Policy = (state: GameState, seat: number) => Move

const moveKey = (move: Move) => (move.type === 'pass' ? 'pass' : move.cards.join(','))

/** 1 for a win, otherwise a small loss that grows with the cards still held. */
function playOut(state: GameState, seat: number, policy: Policy): number {
  let current = state
  for (let step = 0; step < MAX_PLAYOUT_MOVES && current.winner === null; step++) {
    const result = applyMove(current, current.turn, policy(current, current.turn))
    if (!result.ok) return -1
    current = result.state
  }
  if (current.winner === seat) return 1
  return -current.seats[seat]!.hand.length / (2 * 13)
}

/**
 * Deals the cards the others still hold at random, keeping how many each one has. It reuses
 * only which cards are still out, which any player can count, never who holds them.
 */
function guessDeal(state: GameState, seat: number, seed: number): GameState {
  const hidden = shuffle(
    state.seats.flatMap((other, index) => (index === seat ? [] : other.hand)),
    seed,
  )
  let dealt = 0
  const seats = state.seats.map((other, index) => {
    if (index === seat) return other
    const hand = hidden.slice(dealt, dealt + other.hand.length)
    dealt += other.hand.length
    return { ...other, hand }
  })
  return { ...state, seats }
}

/**
 * Tries the policy's own pick and a few other legal moves against guessed deals, plays each
 * game out with the policy, and keeps the move that scores best. Seeded, so it is repeatable.
 */
export function bestBySimulation(state: GameState, seat: number, policy: Policy): Move {
  const hint = policy(state, seat)
  const candidates = new Map([[moveKey(hint), hint]])
  for (const move of legalMoves(state, seat)) {
    if (candidates.size >= MAX_CANDIDATES) break
    candidates.set(moveKey(move), move)
  }
  if (state.lastPlay) candidates.set('pass', { type: 'pass' })
  if (candidates.size === 1) return hint

  const totals = new Map<string, number>()
  for (let sample = 0; sample < SAMPLES; sample++) {
    const guess = guessDeal(state, seat, state.log.length * 7919 + seat * 31 + sample)
    for (const [key, move] of candidates) {
      const result = applyMove(guess, seat, move)
      if (!result.ok) continue
      totals.set(key, (totals.get(key) ?? 0) + playOut(result.state, seat, policy))
    }
  }

  let best = hint
  let bestTotal = totals.get(moveKey(hint)) ?? -Infinity
  for (const [key, move] of candidates) {
    const total = totals.get(key) ?? -Infinity
    if (total > bestTotal) [best, bestTotal] = [move, total]
  }
  return best
}
