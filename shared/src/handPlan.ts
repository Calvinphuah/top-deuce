import { cardId, type Card, type CardId } from './cards'
import { classify, type Combo } from './combos'
import { subsets } from './game'

const COMBO_SIZES = [1, 2, 3, 5]

interface Piece {
  combo: Combo
  /** One bit per card of the hand, so pieces and leftover hands compare cheaply. */
  mask: number
}

/** Fewer plays first; between equals, fewer loose singles, which are the hardest to get rid of. */
function isBetter(plan: Combo[], best: Combo[] | null): boolean {
  if (!best) return true
  if (plan.length !== best.length) return plan.length < best.length
  const singles = (combos: Combo[]) => combos.filter((combo) => combo.size === 1).length
  return singles(plan) < singles(best)
}

/**
 * Splits a hand into the fewest plays that empty it, the way a player plans their whole hand.
 * `plan(without)` plans what is left after playing `without`, reusing work between calls.
 */
export function createPlanner(hand: Card[]) {
  const indexes = hand.map((_, index) => index)
  const piecesByCard: Piece[][] = hand.map(() => [])
  for (const size of COMBO_SIZES) {
    for (const picked of subsets(indexes, size)) {
      const combo = classify(picked.map((index) => hand[index]!))
      if (!combo) continue
      const piece = { combo, mask: picked.reduce((mask, index) => mask | (1 << index), 0) }
      for (const index of picked) piecesByCard[index]!.push(piece)
    }
  }

  const memo = new Map<number, Combo[]>()
  function best(mask: number): Combo[] {
    if (mask === 0) return []
    const known = memo.get(mask)
    if (known) return known
    // Every card has to go in some play, so only the plays holding the lowest card need trying.
    const lowest = Math.log2(mask & -mask)
    let result: Combo[] | null = null
    for (const piece of piecesByCard[lowest]!) {
      if ((piece.mask & mask) !== piece.mask) continue
      const plan = [piece.combo, ...best(mask & ~piece.mask)]
      if (isBetter(plan, result)) result = plan
    }
    memo.set(mask, result!)
    return result!
  }

  const ids = hand.map(cardId)
  const fullMask = (1 << hand.length) - 1
  return {
    plan(without: CardId[]): Combo[] {
      const removed = without.reduce((mask, id) => mask | (1 << ids.indexOf(id)), 0)
      return best(fullMask & ~removed)
    },
  }
}
