import { useState } from 'react'
import type { PlayerView } from '@big-two/shared'

/** Scores added up over the rounds played since the page was opened. */
export interface Tally {
  /** Games already added, so a finished round is only counted once. */
  counted: string[]
  totals: number[]
  rounds: number
}

export const EMPTY_TALLY: Tally = { counted: [], totals: [], rounds: 0 }

/** Adds one finished round to the running totals. Returns the same tally if it was already counted. */
export function addRound(tally: Tally, gameId: string, scores: number[]): Tally {
  if (tally.counted.includes(gameId)) return tally
  return {
    counted: [...tally.counted, gameId],
    totals: scores.map((score, seat) => score + (tally.totals[seat] ?? 0)),
    rounds: tally.rounds + 1,
  }
}

/** Keeps the running totals up to date as rounds finish. */
export function useTally(view: PlayerView | null): Tally {
  const [tally, setTally] = useState(EMPTY_TALLY)
  if (!view?.scores) return tally
  // State that follows a prop is updated during render, not in an effect.
  const next = addRound(tally, view.gameId, view.scores)
  if (next !== tally) setTally(next)
  return next
}
