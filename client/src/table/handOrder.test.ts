import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { parseCard } from '@big-two/shared'
import { moveId, sortIds, syncOrder } from './handOrder'
import { useHandOrder } from './useHandOrder'

const cards = (ids: string) => ids.split(' ').map(parseCard)

describe('sortIds', () => {
  it('sorts by number, lowest first', () => {
    expect(sortIds(cards('15S 3D 14H'), 'number')).toEqual(['3D', '14H', '15S'])
  })

  it('sorts by suit (diamonds, clubs, hearts, spades), then number', () => {
    expect(sortIds(cards('3S 4D 3D 5C'), 'suit')).toEqual(['3D', '4D', '5C', '3S'])
  })
})

describe('moveId', () => {
  it('moves one card to a new slot', () => {
    expect(moveId(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveId(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
  })
})

describe('syncOrder', () => {
  it('drops played cards and keeps the rest where they were', () => {
    expect(syncOrder(['9H', '3D', '5C'], cards('3D 9H'))).toEqual(['9H', '3D'])
  })

  it('sorts by number when there is no order yet', () => {
    expect(syncOrder([], cards('9H 3D'))).toEqual(['3D', '9H'])
  })

  it('starts fresh for a new deal', () => {
    expect(syncOrder(['9H', '3D'], cards('4C 6S'))).toEqual(['4C', '6S'])
  })
})

describe('useHandOrder', () => {
  const hand = cards('3S 4D 3D')

  it('starts sorted by number', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    expect(result.current.order).toEqual(['3D', '3S', '4D'])
    expect(result.current.mode).toBe('number')
  })

  it('switches between number and suit when you have not arranged the hand yourself', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    act(() => result.current.cycleSort())
    expect(result.current.mode).toBe('suit')
    expect(result.current.order).toEqual(['3D', '4D', '3S'])

    act(() => result.current.cycleSort())
    expect(result.current.mode).toBe('number')
    expect(result.current.order).toEqual(['3D', '3S', '4D'])
  })

  it('keeps your own arrangement as a third mode that sorting never loses', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    act(() => result.current.move(0, 2))
    const mine = result.current.order
    expect(mine).toEqual(['3S', '4D', '3D'])
    expect(result.current.mode).toBe('mine')

    act(() => result.current.cycleSort())
    expect(result.current.mode).toBe('number')
    act(() => result.current.cycleSort())
    expect(result.current.mode).toBe('suit')
    act(() => result.current.cycleSort())
    expect(result.current.mode).toBe('mine')
    expect(result.current.order).toEqual(mine)
  })

  it('makes a drag from a sorted view your new arrangement', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    act(() => result.current.cycleSort())
    act(() => result.current.move(2, 0))
    expect(result.current.mode).toBe('mine')
    expect(result.current.order).toEqual(['3S', '3D', '4D'])
  })

  it('drops played cards from your arrangement', () => {
    const { result, rerender } = renderHook(({ current }) => useHandOrder(current), {
      initialProps: { current: hand },
    })
    act(() => result.current.move(0, 2))
    rerender({ current: cards('3S 3D') })
    expect(result.current.order).toEqual(['3S', '3D'])
    expect(result.current.mode).toBe('mine')
  })

  it('forgets your arrangement on a new deal', () => {
    const { result, rerender } = renderHook(({ current }) => useHandOrder(current), {
      initialProps: { current: hand },
    })
    act(() => result.current.move(0, 2))
    rerender({ current: cards('5C 4H') })
    expect(result.current.mode).toBe('number')
    expect(result.current.order).toEqual(['4H', '5C'])
  })
})
