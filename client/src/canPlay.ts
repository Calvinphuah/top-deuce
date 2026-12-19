import { beats, classify, type Card, type Play } from '@big-two/shared'

/** Whether the picked cards make a hand that may go on the table now. Play stays grey until then. */
export function canPlay(selected: Card[], lastPlay: Play | null): boolean {
  const combo = classify(selected)
  if (!combo) return false
  return lastPlay ? beats(combo, lastPlay.combo) : true
}
