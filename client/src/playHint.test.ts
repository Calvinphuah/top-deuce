import { describe, expect, it } from 'vitest'
import { parseCard } from '@big-two/shared'
import { playHint } from './playHint'

const cards = (ids: string) => (ids ? ids.split(' ').map(parseCard) : [])

describe('playHint', () => {
  it('asks you to pick cards when none are selected', () => {
    expect(playHint(cards(''))).toBe('pick cards')
  })

  it('names the hand your selection makes', () => {
    expect(playHint(cards('7D'))).toBe('single')
    expect(playHint(cards('7D 7S'))).toBe('pair')
    expect(playHint(cards('3D 4C 5H 6S 7D'))).toBe('straight')
    expect(playHint(cards('9D 9C 9H 4S 4D'))).toBe('full house')
  })

  it('says so when the selection is not a hand', () => {
    expect(playHint(cards('7D 8S'))).toBe('not a hand')
  })
})
