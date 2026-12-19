import { beats, cardId, classify, type Card, type Play } from '@big-two/shared'

/** Whether the picked cards can be played right now. The server still has the final say. */
export function canPlay(selected: Card[], lastPlay: Play | null, firstMove = false): boolean {
  const combo = classify(selected)
  if (!combo) return false
  if (firstMove && !selected.some((card) => cardId(card) === '3D')) return false
  return lastPlay ? beats(combo, lastPlay.combo) : true
}
