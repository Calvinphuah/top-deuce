import { describe, expect, it } from 'vitest'
import { cardId, parseCard } from './cards'
import { beats, classify, type Combo } from './combos'

const cards = (ids: string) => ids.split(' ').map(parseCard)
const combo = (ids: string): Combo => {
  const result = classify(cards(ids))
  if (!result) throw new Error(`Not a combo: ${ids}`)
  return result
}

describe('classify', () => {
  it('rejects cards that make no combo', () => {
    expect(classify(cards('3D 4D'))).toBeNull()
    expect(classify(cards('3D 3C 3H 3S'))).toBeNull()
    expect(classify([])).toBeNull()
  })

  it('finds a straight with mixed suits', () => {
    expect(combo('10D 11C 12H 13S 14D').kind).toBe('straight')
  })

  it('rejects J-Q-K-A-2', () => {
    expect(classify(cards('11D 12C 13H 14S 15D'))).toBeNull()
  })

  it('accepts A-2-3-4-5 and 2-3-4-5-6 as straights', () => {
    expect(combo('14D 15C 3H 4S 5D').kind).toBe('straight')
    expect(combo('15C 3H 4S 5D 6D').kind).toBe('straight')
  })

  it('lays low straights out from the A or 2', () => {
    expect(combo('3H 4S 5D 14D 15C').cards.map(cardId)).toEqual(['14D', '15C', '3H', '4S', '5D'])
    expect(combo('3H 4H 5H 6H 15H').cards.map(cardId)).toEqual(['15H', '3H', '4H', '5H', '6H'])
  })

  it('finds a flush, full house, four of a kind and straight flush', () => {
    expect(combo('3S 5S 7S 9S 11S').kind).toBe('flush')
    expect(combo('4D 4C 4H 13S 13D').kind).toBe('fullHouse')
    expect(combo('9D 9C 9H 9S 3D').kind).toBe('fourOfAKind')
    expect(combo('10S 11S 12S 13S 14S').kind).toBe('straightFlush')
  })
})

describe('beats', () => {
  it('compares singles by number, then suit', () => {
    expect(beats(combo('15D'), combo('14S'))).toBe(true)
    expect(beats(combo('5S'), combo('5H'))).toBe(true)
    expect(beats(combo('5H'), combo('5S'))).toBe(false)
  })

  it('compares pairs by number, then the highest suit', () => {
    expect(beats(combo('5D 5S'), combo('5C 5H'))).toBe(true)
    expect(beats(combo('6D 6C'), combo('5H 5S'))).toBe(true)
  })

  it('never lets a different number of cards beat the last play', () => {
    expect(beats(combo('5D 5S'), combo('3D'))).toBe(false)
  })

  it('ranks straights A-2-3-4-5 < 2-3-4-5-6 < 3-4-5-6-7', () => {
    const lowest = combo('14D 15C 3H 4S 5S')
    const second = combo('15D 3C 4H 5S 6D')
    const third = combo('3D 4C 5H 6S 7D')
    expect(beats(second, lowest)).toBe(true)
    expect(beats(third, second)).toBe(true)
    expect(beats(lowest, third)).toBe(false)
  })

  it('compares flushes by suit first', () => {
    expect(beats(combo('3S 5S 7S 9S 11S'), combo('5H 7H 9H 12H 14H'))).toBe(true)
  })

  it('ranks flush > straight, full house > flush, four of a kind > full house', () => {
    expect(beats(combo('3D 5D 7D 9D 11D'), combo('10S 11C 12H 13S 14S'))).toBe(true)
    expect(beats(combo('3D 3C 3H 4S 4D'), combo('3S 5S 7S 9S 11S'))).toBe(true)
    expect(beats(combo('9D 9C 9H 9S 3D'), combo('14D 14C 14H 13S 13D'))).toBe(true)
  })

  it('compares full houses by the three of a kind', () => {
    expect(beats(combo('4D 4C 4H 13S 13D'), combo('3D 3C 3H 15S 15D'))).toBe(true)
  })

  it('ranks straight flushes by number first, then suit', () => {
    const royalSpades = combo('10S 11S 12S 13S 14S')
    const royalHearts = combo('10H 11H 12H 13H 14H')
    expect(beats(royalSpades, royalHearts)).toBe(true)
    expect(beats(royalSpades, combo('15D 15C 15H 15S 3D'))).toBe(true)
    expect(beats(combo('3D 4D 5D 6D 7D'), combo('14S 15S 3S 4S 5S'))).toBe(true)
  })
})
