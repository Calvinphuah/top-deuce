import type { CardId } from '@big-two/shared'
import { dropIndex } from './layout'

/** Pointer travel before a press becomes a drag instead of a click. */
const DRAG_THRESHOLD = 6

export interface DragState {
  id: CardId
  from: number
  pointerStartX: number
  cardStartX: number
  /** Where the card's left edge is now. */
  x: number
  moved: boolean
}

export type DragResult = { type: 'toggle'; id: CardId } | { type: 'move'; from: number; to: number }

export function beginDrag(id: CardId, from: number, pointerX: number, cardX: number): DragState {
  return { id, from, pointerStartX: pointerX, cardStartX: cardX, x: cardX, moved: false }
}

export function followDrag(drag: DragState, pointerX: number): DragState {
  const travel = pointerX - drag.pointerStartX
  if (!drag.moved && Math.abs(travel) < DRAG_THRESHOLD) return drag
  return { ...drag, moved: true, x: drag.cardStartX + travel }
}

/** What a release means: a click selects, a drag moves the card, a drop in place does nothing. */
export function finishDrag(drag: DragState, count: number, width: number): DragResult | null {
  if (!drag.moved) return { type: 'toggle', id: drag.id }
  const to = dropIndex(drag.x, count, width)
  return to === drag.from ? null : { type: 'move', from: drag.from, to }
}
