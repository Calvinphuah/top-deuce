import { cardValue, suitIndex, type Card, type Rank } from './cards'

export type ComboKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'flush'
  | 'fullHouse'
  | 'fourOfAKind'
  | 'straightFlush'

export interface Combo {
  kind: ComboKind
  cards: Card[]
  size: 1 | 2 | 3 | 5
  /** Higher key beats lower key within the same kind. */
  key: number
}

const FIVE_CARD_ORDER: ComboKind[] = [
  'straight',
  'flush',
  'fullHouse',
  'fourOfAKind',
  'straightFlush',
]

/** Valid straights, lowest first. A and 2 only count low; no wrap-arounds like J-Q-K-A-2. */
const STRAIGHTS: Rank[][] = [
  [14, 15, 3, 4, 5],
  [15, 3, 4, 5, 6],
  ...[3, 4, 5, 6, 7, 8, 9, 10].map((low) => [0, 1, 2, 3, 4].map((step) => (low + step) as Rank)),
]

const topCard = (cards: Card[]): Card =>
  cards.reduce((best, card) => (cardValue(card) > cardValue(best) ? card : best))

function rankCounts(cards: Card[]): Map<Rank, number> {
  const counts = new Map<Rank, number>()
  for (const card of cards) counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1)
  return counts
}

const sameRank = (cards: Card[]) => cards.every((card) => card.rank === cards[0]!.rank)

function straightKey(cards: Card[]): number | null {
  const ranks = new Set(cards.map((card) => card.rank))
  const index = STRAIGHTS.findIndex((straight) => straight.every((rank) => ranks.has(rank)))
  if (index === -1) return null
  const topRank = STRAIGHTS[index]![4]!
  const top = cards.find((card) => card.rank === topRank)!
  return index * 4 + suitIndex(top.suit)
}

/** Lays a straight out low to high, so A-2-3-4-5 shows the A and 2 first. */
function straightOrder(cards: Card[], key: number): Card[] {
  const ranks = STRAIGHTS[Math.floor(key / 4)]!
  return [...cards].sort((a, b) => ranks.indexOf(a.rank) - ranks.indexOf(b.rank))
}

function classifyFive(cards: Card[]): Combo | null {
  const isFlush = cards.every((card) => card.suit === cards[0]!.suit)
  const straight = straightKey(cards)
  const make = (kind: ComboKind, key: number, ordered = cards): Combo => ({
    kind,
    cards: ordered,
    size: 5,
    key,
  })

  if (isFlush && straight !== null)
    return make('straightFlush', straight, straightOrder(cards, straight))

  const counts = [...rankCounts(cards).entries()]
  const rankWithCount = (count: number) => counts.find(([, n]) => n === count)?.[0]
  const four = rankWithCount(4)
  if (four) return make('fourOfAKind', four)
  const three = rankWithCount(3)
  if (three && rankWithCount(2)) return make('fullHouse', three)

  if (isFlush) {
    const top = topCard(cards)
    return make('flush', suitIndex(top.suit) * 100 + cardValue(top))
  }
  if (straight !== null) return make('straight', straight, straightOrder(cards, straight))
  return null
}

export function classify(cards: Card[]): Combo | null {
  switch (cards.length) {
    case 1:
      return { kind: 'single', cards, size: 1, key: cardValue(cards[0]!) }
    case 2:
      return sameRank(cards)
        ? { kind: 'pair', cards, size: 2, key: cardValue(topCard(cards)) }
        : null
    case 3:
      return sameRank(cards) ? { kind: 'triple', cards, size: 3, key: cards[0]!.rank } : null
    case 5:
      return classifyFive(cards)
    default:
      return null
  }
}

export function beats(next: Combo, previous: Combo): boolean {
  if (next.size !== previous.size) return false
  if (next.size === 5) {
    const order = FIVE_CARD_ORDER.indexOf(next.kind) - FIVE_CARD_ORDER.indexOf(previous.kind)
    if (order !== 0) return order > 0
  }
  return next.key > previous.key
}
