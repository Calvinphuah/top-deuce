import { classify, type Card, type ComboKind } from '@big-two/shared'

const HAND_NAMES: Record<ComboKind, string> = {
  single: 'single',
  pair: 'pair',
  triple: 'triple',
  straight: 'straight',
  flush: 'flush',
  fullHouse: 'full house',
  fourOfAKind: 'four of a kind',
  straightFlush: 'straight flush',
}

/** The small line under Play: what the selected cards make, before you commit to them. */
export function playHint(selected: Card[]): string {
  if (selected.length === 0) return 'pick cards'
  const combo = classify(selected)
  return combo ? HAND_NAMES[combo.kind] : 'not a hand'
}
