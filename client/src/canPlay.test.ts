import { describe, expect, it } from 'vitest'
import { classify, parseCard, type Play } from '@big-two/shared'
import { canPlay } from './canPlay'

const cards = (ids: string) => (ids ? ids.split(' ').map(parseCard) : [])
const play = (ids: string): Play => ({ seat: 1, combo: classify(cards(ids))! })

describe('canPlay', () => {
  it('is false with nothing picked', () => {
    expect(canPlay(cards(''), null)).toBe(false)
  })

  it('is true for any real hand when the table is clear', () => {
    expect(canPlay(cards('7D'), null)).toBe(true)
    expect(canPlay(cards('7D 7S'), null)).toBe(true)
    expect(canPlay(cards('3D 4C 5H 6S 7D'), null)).toBe(true)
  })

  it('is false when the picked cards are not a hand', () => {
    expect(canPlay(cards('7D 8S'), null)).toBe(false)
  })

  it('is true only when the hand beats the last play', () => {
    expect(canPlay(cards('9D 9S'), play('7D 7S'))).toBe(true)
    expect(canPlay(cards('5D 5S'), play('7D 7S'))).toBe(false)
  })

  it('is false when the hand is a different size from the last play', () => {
    expect(canPlay(cards('15S'), play('7D 7S'))).toBe(false)
  })

  it('needs the 3 of diamonds in the opening play', () => {
    expect(canPlay(cards('7D'), null, true)).toBe(false)
    expect(canPlay(cards('3D'), null, true)).toBe(true)
  })
})
