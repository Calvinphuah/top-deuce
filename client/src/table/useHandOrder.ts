import { useState } from 'react'
import type { Card, CardId } from '@big-two/shared'
import { isNewDeal, moveId, sortIds, syncOrder, type SortMode } from './handOrder'

/** How the hand is shown: sorted for you, or in the order you dragged it into. */
export type HandMode = SortMode | 'mine'

/**
 * The order your hand is shown in. One Sort button cycles number → suit → mine.
 * "Mine" is the order you made by dragging, kept apart so a sort can never lose it.
 */
export function useHandOrder(hand: Card[]) {
  const [chosen, setChosen] = useState<HandMode>('number')
  const [saved, setSaved] = useState<CardId[] | null>(null)

  // Worked out while rendering, not copied into state with an effect (React: "You Might Not Need an Effect").
  const mine = saved && !isNewDeal(saved, hand) ? syncOrder(saved, hand) : null
  const mode: HandMode = chosen === 'mine' && !mine ? 'number' : chosen
  const order = mode === 'mine' && mine ? mine : sortIds(hand, mode === 'suit' ? 'suit' : 'number')

  function move(from: number, to: number) {
    setSaved(moveId(order, from, to))
    setChosen('mine')
  }

  function cycleSort() {
    const modes: HandMode[] = mine ? ['number', 'suit', 'mine'] : ['number', 'suit']
    setChosen(modes[(modes.indexOf(mode) + 1) % modes.length]!)
  }

  return { order, mode, move, cycleSort }
}
