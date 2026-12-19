export const CARD_WIDTH = 84
export const CARD_HEIGHT = 118

const EDGE_MARGIN = 48
/** Cards overlap like a held fan, leaving each card's corner index readable. */
const MAX_GAP = 58
const DEGREES_PER_CARD = 1.6
const DROP_PER_STEP = 0.6

/** Horizontal distance between neighbouring cards: overlap more when the table is narrow. */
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

/** A gentle arc for a held hand: outer cards tilt out and sit a little lower. */
export function fanTilt(index: number, count: number): { y: number; rotation: number } {
  const fromMiddle = index - (count - 1) / 2
  if (fromMiddle === 0) return { y: 0, rotation: 0 }
  return {
    y: fromMiddle ** 2 * DROP_PER_STEP,
    rotation: (fromMiddle * DEGREES_PER_CARD * Math.PI) / 180,
  }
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
