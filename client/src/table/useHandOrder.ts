import { useState } from 'react'
import type { Card, CardId } from '@big-two/shared'
import { isNewDeal, moveId, sortIds, syncOrder, type SortMode } from './handOrder'

/** The order you arranged your hand in, with sort buttons and a one-step undo after a sort. */
export function useHandOrder(hand: Card[]) {
  const [saved, setSaved] = useState<CardId[]>([])
  const [beforeSort, setBeforeSort] = useState<CardId[] | null>(null)

  // Worked out while rendering, not copied into state with an effect (React: "You Might Not Need an Effect").
  const order = syncOrder(saved, hand)
  const undoOrder = beforeSort && !isNewDeal(beforeSort, hand) ? syncOrder(beforeSort, hand) : null

  function move(from: number, to: number) {
    setSaved(moveId(order, from, to))
    setBeforeSort(null)
  }

  function sort(mode: SortMode) {
    setBeforeSort(order)
    setSaved(sortIds(hand, mode))
  }

  function undo() {
    if (!undoOrder) return
    setSaved(undoOrder)
    setBeforeSort(null)
  }

  return { order, move, sort, undo, canUndo: undoOrder !== null }
}
