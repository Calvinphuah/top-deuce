import type { Rank } from '@big-two/shared'

/** One suit symbol on a card's face. Column is -1 left, 0 middle, 1 right; row runs 0 (top) to 1 (bottom). */
export interface Pip {
  column: -1 | 0 | 1
  row: number
  flipped: boolean
}

/** How many suit symbols a card shows. Court cards show a picture instead. */
export function pipCount(rank: Rank): number {
  if (rank === 14) return 1
  if (rank === 15) return 2
  return rank <= 10 ? rank : 0
}

const pip = (column: Pip['column'], row: number): Pip => ({ column, row, flipped: row > 0.5 })
const sides = (...rows: number[]): Pip[] => rows.flatMap((row) => [pip(-1, row), pip(1, row)])
const middle = (...rows: number[]): Pip[] => rows.map((row) => pip(0, row))

// The arrangement printed on every standard deck.
const LAYOUTS: Record<number, Pip[]> = {
  0: [],
  1: middle(0.5),
  2: middle(0, 1),
  3: middle(0, 0.5, 1),
  4: sides(0, 1),
  5: [...sides(0, 1), ...middle(0.5)],
  6: sides(0, 0.5, 1),
  7: [...sides(0, 0.5, 1), ...middle(0.25)],
  8: [...sides(0, 0.5, 1), ...middle(0.25, 0.75)],
  9: [...sides(0, 1 / 3, 2 / 3, 1), ...middle(0.5)],
  10: [...sides(0, 1 / 3, 2 / 3, 1), ...middle(1 / 6, 5 / 6)],
}

/** Where each suit symbol goes on a card, laid out like a printed deck. */
export function pipLayout(rank: Rank): Pip[] {
  return LAYOUTS[pipCount(rank)] ?? []
}
