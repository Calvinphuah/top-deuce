import { describe, expect, it } from 'vitest'
import { classify, parseCard, type PlayerView } from '@big-two/shared'
import { soundsFor } from './sounds'

const view = (overrides: Partial<PlayerView> = {}): PlayerView => ({
  gameId: 'g1',
  seat: 0,
  hand: [],
  others: [],
  turn: 1,
  lastPlay: null,
  firstMove: false,
  passed: [],
  winner: null,
  scores: null,
  log: [],
  ...overrides,
})
const play = (seat: number, ids: string) => ({
  seat,
  combo: classify(ids.split(' ').map(parseCard))!,
})

describe('soundsFor', () => {
  it('is silent when nothing happened', () => {
    expect(soundsFor(view(), view())).toEqual([])
  })

  it('snaps a card down when someone plays', () => {
    expect(soundsFor(view(), view({ lastPlay: play(1, '4D'), turn: 2 }))).toEqual(['card'])
  })

  it('makes the pass sound when another seat passes', () => {
    const before = view({ lastPlay: play(1, '4D'), turn: 2 })
    expect(soundsFor(before, { ...before, passed: [2], turn: 3 })).toEqual(['pass'])
  })

  it('chimes when the turn comes round to you', () => {
    const before = view({ lastPlay: play(2, '4D'), turn: 3 })
    expect(soundsFor(before, { ...before, passed: [3], turn: 0 })).toEqual(['pass', 'turn'])
  })

  it('plays the winning tune instead of a chime when you go out', () => {
    const before = view({ turn: 0 })
    const after = view({ turn: 0, lastPlay: play(0, '4D'), winner: 0 })
    expect(soundsFor(before, after)).toEqual(['card', 'win'])
  })

  it('plays the losing tune when a bot goes out', () => {
    const after = view({ lastPlay: play(1, '4D'), winner: 1 })
    expect(soundsFor(view(), after)).toEqual(['card', 'lose'])
  })

  it('plays the deal, and nothing else, when a new game arrives', () => {
    expect(soundsFor(null, view({ turn: 0 }))).toEqual(['deal'])
    expect(soundsFor(view({ gameId: 'old', winner: 1 }), view({ turn: 0 }))).toEqual(['deal'])
  })
})
