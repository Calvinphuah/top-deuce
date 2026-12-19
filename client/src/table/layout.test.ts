import { describe, expect, it } from 'vitest'
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  dropIndex,
  fanTilt,
  handRows,
  layoutHand,
  tableMetrics,
} from './layout'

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

describe('a hand on a phone', () => {
  const PHONE = 350

  it('keeps one row while the cards still fit', () => {
    expect(handRows(13, 900)).toBe(1)
    expect(handRows(6, PHONE)).toBe(1)
  })

  it('splits a full hand into two rows on a narrow table', () => {
    expect(handRows(13, PHONE)).toBe(2)
    const positions = layoutHand(13, PHONE)
    const top = positions.filter((position) => position.y === 0)
    const bottom = positions.filter((position) => position.y > 0)
    expect(top).toHaveLength(7)
    expect(bottom).toHaveLength(6)
  })

  it('keeps every card inside the table with room to read its corner', () => {
    const positions = layoutHand(13, PHONE)
    for (const { x } of positions) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + CARD_WIDTH).toBeLessThanOrEqual(PHONE)
    }
    expect(positions[1]!.x - positions[0]!.x).toBeGreaterThanOrEqual(34)
  })
})

describe('layoutHand on a medium table', () => {
  it('leaves room at the sides for the fan to tilt without leaving the table', () => {
    const positions = layoutHand(13, 760)
    expect(positions[0]!.x).toBeGreaterThanOrEqual(48)
    expect(positions[12]!.x + CARD_WIDTH).toBeLessThanOrEqual(760 - 48)
  })
})

describe('tableMetrics', () => {
  it('uses the roomy layout on a wide table', () => {
    const metrics = tableMetrics(1200, 560, 13)
    expect(metrics.compact).toBe(false)
    expect(metrics.handY + CARD_HEIGHT).toBeLessThan(560)
  })

  it('fits both hand rows inside a short phone table', () => {
    const metrics = tableMetrics(350, 460, 13)
    expect(metrics.compact).toBe(true)
    expect(metrics.handY + metrics.handHeight).toBeLessThanOrEqual(460)
    expect(metrics.pileY).toBeLessThan(metrics.handY)
  })
})

describe('dropIndex', () => {
  it('picks the slot nearest to where a card is dropped', () => {
    const positions = layoutHand(5, 900)
    expect(dropIndex({ x: positions[3]!.x + 2, y: 0 }, 5, 900)).toBe(3)
    expect(dropIndex({ x: -50, y: 0 }, 5, 900)).toBe(0)
    expect(dropIndex({ x: 5000, y: 0 }, 5, 900)).toBe(4)
  })

  it('tells the two rows apart on a phone', () => {
    const positions = layoutHand(13, 350)
    expect(dropIndex(positions[2]!, 13, 350)).toBe(2)
    expect(dropIndex(positions[9]!, 13, 350)).toBe(9)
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
