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
    expect(result.current.canUndo).toBe(false)
  })

  it('undoes a sort back to the order before it', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    act(() => result.current.move(0, 2))
    const custom = result.current.order
    act(() => result.current.sort('suit'))
    expect(result.current.order).toEqual(['3D', '4D', '3S'])
    expect(result.current.canUndo).toBe(true)

    act(() => result.current.undo())
    expect(result.current.order).toEqual(custom)
    expect(result.current.canUndo).toBe(false)
  })

  it('forgets the undo once you drag a card', () => {
    const { result } = renderHook(() => useHandOrder(hand))
    act(() => result.current.sort('suit'))
    act(() => result.current.move(0, 1))
    expect(result.current.canUndo).toBe(false)
  })

  it('keeps your order when cards are played', () => {
    const { result, rerender } = renderHook(({ current }) => useHandOrder(current), {
      initialProps: { current: hand },
    })
    act(() => result.current.move(2, 0))
    expect(result.current.order).toEqual(['4D', '3D', '3S'])
    rerender({ current: cards('3S 4D') })
    expect(result.current.order).toEqual(['4D', '3S'])
  })

  it('forgets the undo when a new hand is dealt', () => {
    const { result, rerender } = renderHook(({ current }) => useHandOrder(current), {
      initialProps: { current: hand },
    })
    act(() => result.current.sort('suit'))
    rerender({ current: cards('5C 9H 15S') })
    expect(result.current.canUndo).toBe(false)
  })
})
