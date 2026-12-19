export type Suit = 'D' | 'C' | 'H' | 'S'
/** 11 = J, 12 = Q, 13 = K, 14 = A, 15 = 2 */
export type Rank = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15

export interface Card {
  rank: Rank
  suit: Suit
}

/** Rank then suit letter, e.g. "3D", "10S", "15H" (2 of hearts). */
export type CardId = string

export const SUITS: readonly Suit[] = ['D', 'C', 'H', 'S']
export const RANKS: readonly Rank[] = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

export const suitIndex = (suit: Suit): number => SUITS.indexOf(suit)

export const cardId = (card: Card): CardId => `${card.rank}${card.suit}`

export function parseCard(id: CardId): Card {
  const rank = Number(id.slice(0, -1))
  const suit = id.slice(-1)
  if (!RANKS.includes(rank as Rank) || !SUITS.includes(suit as Suit)) {
    throw new Error(`Bad card id: ${id}`)
  }
  return { rank: rank as Rank, suit: suit as Suit }
}

const RANK_LABELS: Partial<Record<Rank, string>> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2' }
const SUIT_SYMBOLS: Record<Suit, string> = { D: '♦', C: '♣', H: '♥', S: '♠' }

export const rankLabel = (rank: Rank): string => RANK_LABELS[rank] ?? String(rank)
export const suitSymbol = (suit: Suit): string => SUIT_SYMBOLS[suit]
export const cardLabel = (card: Card): string => `${rankLabel(card.rank)}${suitSymbol(card.suit)}`

/** One number per card: higher beats lower. Number decides first, then suit. */
export const cardValue = (card: Card): number => card.rank * 4 + suitIndex(card.suit)

export function fullDeck(): Card[] {
  return RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })))
}

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => cardValue(a) - cardValue(b))
}

/** Seeded Fisher-Yates with mulberry32, so tests and Cypress get repeatable deals. */
export function shuffle(cards: Card[], seed: number): Card[] {
  const result = [...cards]
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}
