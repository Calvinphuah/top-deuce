import type { CardId } from '@big-two/shared'
import { dropIndex, type Point } from './layout'

/** Pointer travel before a press becomes a drag instead of a click. */
const DRAG_THRESHOLD = 6

export interface DragState {
  id: CardId
  from: number
  pointerStart: Point
  cardStart: Point
  /** Where the card's top-left corner is now. */
  x: number
  y: number
  moved: boolean
}

export type DragResult = { type: 'toggle'; id: CardId } | { type: 'move'; from: number; to: number }

export function beginDrag(id: CardId, from: number, pointer: Point, card: Point): DragState {
  // Copy the points: PixiJS hands out one pointer object and keeps updating it in place.
  return {
    id,
    from,
    pointerStart: { x: pointer.x, y: pointer.y },
    cardStart: { x: card.x, y: card.y },
    x: card.x,
    y: card.y,
    moved: false,
  }
}

export function followDrag(drag: DragState, pointer: Point): DragState {
  const travel = { x: pointer.x - drag.pointerStart.x, y: pointer.y - drag.pointerStart.y }
  if (!drag.moved && Math.hypot(travel.x, travel.y) < DRAG_THRESHOLD) return drag
  return { ...drag, moved: true, x: drag.cardStart.x + travel.x, y: drag.cardStart.y + travel.y }
}

/** What a release means: a click selects, a drag moves the card, a drop in place does nothing. */
export function finishDrag(drag: DragState, count: number, width: number): DragResult | null {
  if (!drag.moved) return { type: 'toggle', id: drag.id }
  const to = dropIndex(drag, count, width)
  return to === drag.from ? null : { type: 'move', from: drag.from, to }
}
