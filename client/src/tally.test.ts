import { describe, expect, it } from 'vitest'
import { addRound, EMPTY_TALLY } from './tally'

describe('addRound', () => {
  it('starts the totals from the first finished round', () => {
    expect(addRound(EMPTY_TALLY, 'g1', [0, -3, -20, -1]).totals).toEqual([0, -3, -20, -1])
  })

  it('adds each later round on top', () => {
    const first = addRound(EMPTY_TALLY, 'g1', [0, -3, -20, -1])
    const second = addRound(first, 'g2', [-5, 0, -2, -2])
    expect(second.totals).toEqual([-5, -3, -22, -3])
    expect(second.rounds).toBe(2)
  })

  it('never counts the same round twice', () => {
    const first = addRound(EMPTY_TALLY, 'g1', [0, -3, -20, -1])
    expect(addRound(first, 'g1', [0, -3, -20, -1])).toBe(first)
  })
})
