export const CARD_WIDTH = 72
export const CARD_HEIGHT = 100

const EDGE_MARGIN = 16
const MAX_GAP = CARD_WIDTH + 8

/** Horizontal distance between neighbouring cards: overlap when the table is narrow. */
function cardGap(count: number, width: number): number {
  if (count <= 1) return 0
  const available = width - EDGE_MARGIN * 2 - CARD_WIDTH
  return Math.min(MAX_GAP, available / (count - 1))
}

/** Left edge of each card in a centred row, measured from the table's left side. */
export function layoutHand(count: number, width: number): { x: number; y: number }[] {
  const gap = cardGap(count, width)
  const rowWidth = gap * (count - 1) + CARD_WIDTH
  const start = (width - rowWidth) / 2
  return Array.from({ length: count }, (_, index) => ({ x: start + index * gap, y: 0 }))
}

/** The slot a dragged card lands in, from the x of its left edge. */
export function dropIndex(x: number, count: number, width: number): number {
  const positions = layoutHand(count, width)
  let nearest = 0
  positions.forEach((position, index) => {
    if (Math.abs(position.x - x) < Math.abs(positions[nearest]!.x - x)) nearest = index
  })
  return nearest
}
