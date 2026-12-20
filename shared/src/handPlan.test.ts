import { describe, expect, it } from 'vitest'
import { cardId, parseCard } from './cards'
import { createPlanner } from './handPlan'

const cards = (ids: string) => ids.split(' ').map(parseCard)
const kinds = (ids: string, without: string[] = []) =>
  createPlanner(cards(ids))
    .plan(without)
    .map((combo) => combo.kind)
    .sort()

describe('createPlanner', () => {
  it('empties a hand in the fewest plays', () => {
    expect(kinds('3D 4C 5H 6S 7D 9C 9H')).toEqual(['pair', 'straight'])
  })

  it('uses a full house rather than a pair plus singles', () => {
    expect(kinds('8C 8H 8S 13D 13C 4D')).toEqual(['fullHouse', 'single'])
  })

  it('plans what is left once some cards are played', () => {
    expect(kinds('3D 4C 5H 6S 7D 9C 9H', ['9C', '9H'])).toEqual(['straight'])
  })

  it('returns no plays for an empty hand', () => {
    expect(createPlanner([]).plan([])).toEqual([])
  })

  it('plans a full 13-card hand quickly', () => {
    const hand = cards('3D 4D 5D 6D 7D 8C 9C 10C 11C 12C 13H 13S 14H')
    const plan = createPlanner(hand).plan([])
    expect(plan.flatMap((combo) => combo.cards.map(cardId)).sort()).toEqual(hand.map(cardId).sort())
    expect(plan.length).toBeLessThanOrEqual(4)
  })
})
