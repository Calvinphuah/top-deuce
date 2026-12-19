import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { classify, parseCard, type Play } from '@big-two/shared'
import { pileJitter, playKey, usePile } from './pile'

const play = (seat: number, ids: string): Play => ({
  seat,
  combo: classify(ids.split(' ').map(parseCard))!,
})

function renderPile(gameId: string, lastPlay: Play | null) {
  return renderHook(
    (props: { gameId: string; lastPlay: Play | null }) => usePile(props.gameId, props.lastPlay),
    {
      initialProps: { gameId, lastPlay },
    },
  )
}

describe('usePile', () => {
  it('starts empty on a clear table', () => {
    const { result } = renderPile('g1', null)
    expect(result.current).toEqual([])
  })

  it('stacks each new play on top of the earlier ones', () => {
    const first = play(1, '4D')
    const second = play(2, '7S')
    const { result, rerender } = renderPile('g1', first)
    rerender({ gameId: 'g1', lastPlay: second })
    expect(result.current).toEqual([first, second])
  })

  it('does not add the same play twice when the view refreshes', () => {
    const first = play(1, '4D')
    const { result, rerender } = renderPile('g1', first)
    rerender({ gameId: 'g1', lastPlay: play(1, '4D') })
    expect(result.current).toEqual([first])
  })

  it('clears when everyone passes and the table is clear', () => {
    const { result, rerender } = renderPile('g1', play(1, '4D'))
    rerender({ gameId: 'g1', lastPlay: null })
    expect(result.current).toEqual([])
  })

  it('starts over in a new game', () => {
    const next = play(3, '9H')
    const { result, rerender } = renderPile('g1', play(1, '4D'))
    rerender({ gameId: 'g2', lastPlay: next })
    expect(result.current).toEqual([next])
  })

  it('keeps only the top few plays, since older ones are covered', () => {
    const plays = ['3D', '4D', '5D', '6D', '7D', '8D'].map((id, index) => play(index % 4, id))
    const { result, rerender } = renderPile('g1', plays[0]!)
    for (const next of plays.slice(1)) rerender({ gameId: 'g1', lastPlay: next })
    expect(result.current).toEqual(plays.slice(-4))
  })
})

describe('pileJitter', () => {
  it('gives the same play the same small offset every time', () => {
    const key = playKey(play(1, '4D'))
    expect(pileJitter(key)).toEqual(pileJitter(key))
  })

  it('keeps every play close to the middle and only slightly turned', () => {
    for (const id of ['3D', '9H', '13S', '15C']) {
      const { x, y, rotation } = pileJitter(playKey(play(2, id)))
      expect(Math.abs(x)).toBeLessThanOrEqual(16)
      expect(Math.abs(y)).toBeLessThanOrEqual(10)
      expect(Math.abs(rotation)).toBeLessThanOrEqual(0.09)
    }
  })
})
