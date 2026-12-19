import { describe, expect, it } from 'vitest'
import { cardId, cardLabel, cardValue, fullDeck, parseCard, shuffle, sortHand } from './cards'

describe('fullDeck', () => {
  it('has 52 unique cards', () => {
    const ids = fullDeck().map(cardId)
    expect(new Set(ids).size).toBe(52)
  })
})

describe('cardValue', () => {
  it('orders by number first, then suit', () => {
    expect(cardValue(parseCard('3D'))).toBeLessThan(cardValue(parseCard('3S')))
    expect(cardValue(parseCard('3S'))).toBeLessThan(cardValue(parseCard('4D')))
  })

  it('makes 2 of spades the highest card', () => {
    const values = fullDeck().map(cardValue)
    expect(cardValue(parseCard('15S'))).toBe(Math.max(...values))
  })
})

describe('parseCard', () => {
  it('round-trips every card id', () => {
    for (const card of fullDeck()) expect(parseCard(cardId(card))).toEqual(card)
  })
})

describe('shuffle', () => {
  it('gives the same order for the same seed', () => {
    expect(shuffle(fullDeck(), 42)).toEqual(shuffle(fullDeck(), 42))
  })

  it('gives a different order for a different seed', () => {
    expect(shuffle(fullDeck(), 42)).not.toEqual(shuffle(fullDeck(), 43))
  })

  it('does not change the input', () => {
    const deck = fullDeck()
    shuffle(deck, 42)
    expect(deck).toEqual(fullDeck())
  })
})

describe('sortHand', () => {
  it('sorts lowest first', () => {
    const hand = ['15S', '3D', '14H'].map(parseCard)
    expect(sortHand(hand).map(cardId)).toEqual(['3D', '14H', '15S'])
  })
})

describe('cardLabel', () => {
  it('shows face cards, aces and twos the way players read them', () => {
    expect(['3D', '10C', '11H', '14S', '15S'].map((id) => cardLabel(parseCard(id)))).toEqual([
      '3♦',
      '10♣',
      'J♥',
      'A♠',
      '2♠',
    ])
  })
})
