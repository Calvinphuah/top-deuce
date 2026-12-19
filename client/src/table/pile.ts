import { useState } from 'react'
import { cardId, type Play } from '@big-two/shared'

/** Older plays sit fully under the newer ones, so the table only keeps this many. */
const PILE_SIZE = 4

/** Names a play by who made it and which cards, so the same play is never counted twice. */
export const playKey = (play: Play) => `${play.seat}:${play.combo.cards.map(cardId).join(',')}`

/**
 * The plays on the table since it was last cleared, oldest first. The server only sends
 * the latest play, so the table remembers the earlier ones here.
 */
export function usePile(gameId: string, lastPlay: Play | null): Play[] {
  const [pile, setPile] = useState<{ gameId: string; plays: Play[] }>(() => ({
    gameId,
    plays: lastPlay ? [lastPlay] : [],
  }))

  const top = pile.plays.at(-1)
  const sameGame = pile.gameId === gameId
  const changed = !sameGame || (top ? playKey(top) : null) !== (lastPlay ? playKey(lastPlay) : null)
  // React's pattern for state that follows a prop: update during render, not in an effect.
  if (changed) {
    const earlier = sameGame ? pile.plays : []
    const plays = lastPlay ? [...earlier, lastPlay].slice(-PILE_SIZE) : []
    setPile({ gameId, plays })
    return plays
  }
  return pile.plays
}

/** A small, fixed nudge and turn for a play, so the pile looks tossed rather than lined up. */
export function pileJitter(key: string) {
  let hash = 2166136261
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  const unit = (shift: number) => (((hash >>> shift) & 0xff) / 255) * 2 - 1
  return { x: unit(0) * 16, y: unit(8) * 10, rotation: unit(16) * 0.09 }
}
