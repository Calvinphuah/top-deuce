import { describe, expect, it } from 'vitest'
import { CARD_WIDTH, dropIndex, fanTilt, layoutHand } from './layout'

describe('layoutHand', () => {
  it('fits 13 cards inside a narrow table', () => {
    const positions = layoutHand(13, 600)
    expect(positions).toHaveLength(13)
    for (const { x } of positions) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + CARD_WIDTH).toBeLessThanOrEqual(600)
    }
  })

  it('centres the hand', () => {
    const positions = layoutHand(5, 900)
    const left = positions[0]!.x
    const right = 900 - (positions[4]!.x + CARD_WIDTH)
    expect(left).toBeCloseTo(right)
  })

  it('puts a single card in the middle', () => {
    expect(layoutHand(1, 900)[0]!.x).toBeCloseTo((900 - CARD_WIDTH) / 2)
  })

  it('does not spread a small hand across the whole table', () => {
    const [first, second] = layoutHand(3, 1000)
    expect(second!.x - first!.x).toBeLessThanOrEqual(CARD_WIDTH + 8)
  })
})

describe('dropIndex', () => {
  it('picks the slot nearest to where a card is dropped', () => {
    const positions = layoutHand(5, 900)
    expect(dropIndex(positions[3]!.x + 2, 5, 900)).toBe(3)
    expect(dropIndex(-50, 5, 900)).toBe(0)
    expect(dropIndex(5000, 5, 900)).toBe(4)
  })
})

describe('fanTilt', () => {
  it('keeps the middle card upright and level', () => {
    expect(fanTilt(6, 13)).toEqual({ y: 0, rotation: 0 })
  })

  it('tilts the outer cards away from the middle and lowers them evenly', () => {
    const left = fanTilt(0, 13)
    const right = fanTilt(12, 13)
    expect(left.rotation).toBeLessThan(0)
    expect(right.rotation).toBeCloseTo(-left.rotation)
    expect(left.y).toBeGreaterThan(0)
    expect(right.y).toBeCloseTo(left.y)
  })

  it('leaves a single card flat', () => {
    expect(fanTilt(0, 1)).toEqual({ y: 0, rotation: 0 })
  })
})
