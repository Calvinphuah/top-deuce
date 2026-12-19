import { describe, expect, it } from 'vitest'
import type { Rank } from '@big-two/shared'
import { pipCount, pipLayout } from './pips'

describe('pipCount', () => {
  it('counts an ace as one and a two as two', () => {
    expect(pipCount(14)).toBe(1)
    expect(pipCount(15)).toBe(2)
  })

  it('gives number cards their own number', () => {
    expect(pipCount(7)).toBe(7)
    expect(pipCount(10)).toBe(10)
  })

  it('gives court cards no pips', () => {
    expect(pipCount(11)).toBe(0)
    expect(pipCount(13)).toBe(0)
  })
})

describe('pipLayout', () => {
  it('places as many pips as the card is worth', () => {
    const ranks: Rank[] = [14, 15, 3, 4, 5, 6, 7, 8, 9, 10]
    expect(ranks.map((rank) => pipLayout(rank).length)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('never puts two pips on the same spot', () => {
    const spots = pipLayout(10).map((pip) => `${pip.column},${pip.row}`)
    expect(new Set(spots).size).toBe(10)
  })

  it('turns the pips in the bottom half upside down', () => {
    for (const pip of pipLayout(9)) expect(pip.flipped).toBe(pip.row > 0.5)
  })

  it('puts the seventh pip of a seven in the top half only', () => {
    const middle = pipLayout(7).filter((pip) => pip.column === 0)
    expect(middle).toEqual([{ column: 0, row: 0.25, flipped: false }])
  })
})
