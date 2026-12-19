import { describe, expect, it } from 'vitest'
import { beginDrag, finishDrag, followDrag } from './drag'
import { layoutHand } from './layout'

const WIDTH = 900
const COUNT = 5
const positions = layoutHand(COUNT, WIDTH)

describe('drag', () => {
  it('treats a press with a tiny wobble as a click', () => {
    const drag = followDrag(beginDrag('3D', 1, 100, positions[1]!.x), 103)
    expect(finishDrag(drag, COUNT, WIDTH)).toEqual({ type: 'toggle', id: '3D' })
  })

  it('moves a card dropped after one quick flick', () => {
    const start = beginDrag('3D', 0, 100, positions[0]!.x)
    const travel = positions[4]!.x - positions[0]!.x
    const drag = followDrag(start, 100 + travel)
    expect(finishDrag(drag, COUNT, WIDTH)).toEqual({ type: 'move', from: 0, to: 4 })
  })

  it('does nothing when a card is dropped back in its own slot', () => {
    const drag = followDrag(beginDrag('3D', 2, 100, positions[2]!.x), 110)
    expect(finishDrag(drag, COUNT, WIDTH)).toBeNull()
  })

  it('keeps the card moving with the pointer once dragging starts', () => {
    const drag = followDrag(followDrag(beginDrag('3D', 0, 100, 50), 120), 104)
    expect(drag.moved).toBe(true)
    expect(drag.x).toBe(54)
  })
})
