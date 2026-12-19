import { describe, expect, it } from 'vitest'
import { beginDrag, finishDrag, followDrag } from './drag'
import { layoutHand } from './layout'

const WIDTH = 900
const COUNT = 5
const positions = layoutHand(COUNT, WIDTH)
const at = (x: number, y = 0) => ({ x, y })

describe('drag', () => {
  it('treats a press with a tiny wobble as a click', () => {
    const drag = followDrag(beginDrag('3D', 1, at(100), positions[1]!), at(103))
    expect(finishDrag(drag, COUNT, WIDTH)).toEqual({ type: 'toggle', id: '3D' })
  })

  it('moves a card dropped after one quick flick', () => {
    const start = beginDrag('3D', 0, at(100), positions[0]!)
    const travel = positions[4]!.x - positions[0]!.x
    const drag = followDrag(start, at(100 + travel))
    expect(finishDrag(drag, COUNT, WIDTH)).toEqual({ type: 'move', from: 0, to: 4 })
  })

  it('does nothing when a card is dropped back in its own slot', () => {
    const drag = followDrag(beginDrag('3D', 2, at(100), positions[2]!), at(110))
    expect(finishDrag(drag, COUNT, WIDTH)).toBeNull()
  })

  it('keeps the card moving with the pointer once dragging starts', () => {
    const drag = followDrag(
      followDrag(beginDrag('3D', 0, at(100), { x: 50, y: 0 }), at(120)),
      at(104),
    )
    expect(drag.moved).toBe(true)
    expect(drag.x).toBe(54)
  })

  it('follows the pointer up and down too, so a card can change rows on a phone', () => {
    const phone = layoutHand(13, 350)
    const start = beginDrag('3D', 1, at(100, 100), phone[1]!)
    const drag = followDrag(start, at(100 + phone[8]!.x - phone[1]!.x, 100 + phone[8]!.y))
    expect(finishDrag(drag, 13, 350)).toEqual({ type: 'move', from: 1, to: 8 })
  })

  it('remembers where the press began even if the pointer object it was given changes', () => {
    // PixiJS reuses one point object for every pointer event and updates it in place.
    const pointer = at(100)
    const start = beginDrag('3D', 0, pointer, positions[0]!)
    pointer.x = 160
    const drag = followDrag(start, pointer)
    expect(drag.moved).toBe(true)
    expect(drag.x).toBe(positions[0]!.x + 60)
  })
})
