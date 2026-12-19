import { cardId, cardValue, suitIndex, type Card, type CardId } from '@big-two/shared'

export type SortMode = 'number' | 'suit'

export function sortIds(hand: Card[], mode: SortMode): CardId[] {
  const bySuit = (a: Card, b: Card) => suitIndex(a.suit) - suitIndex(b.suit) || a.rank - b.rank
  const byNumber = (a: Card, b: Card) => cardValue(a) - cardValue(b)
  return [...hand].sort(mode === 'suit' ? bySuit : byNumber).map(cardId)
}

export function moveId(order: CardId[], from: number, to: number): CardId[] {
  const result = [...order]
  const [moved] = result.splice(from, 1)
  result.splice(to, 0, moved!)
  return result
}

/** Lines a saved order up with the current hand; on a new deal, starts again sorted by number. */
export function syncOrder(order: CardId[], hand: Card[]): CardId[] {
  if (isNewDeal(order, hand)) return sortIds(hand, 'number')
  const handIds = hand.map(cardId)
  return order.filter((id) => handIds.includes(id))
}

/** Cards only ever leave a hand, so a card the saved order has never seen means a fresh deal. */
export function isNewDeal(order: CardId[], hand: Card[]): boolean {
  return hand.some((card) => !order.includes(cardId(card)))
}
