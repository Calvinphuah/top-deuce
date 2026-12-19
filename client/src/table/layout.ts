export const CARD_WIDTH = 92
export const CARD_HEIGHT = 130

/** Cards overlap like a held fan, leaving each card's corner index readable. */
const MAX_GAP = 64
/** Below this gap the corner index gets covered, so the hand splits into two rows. */
const MIN_GAP = 34
/** How far the front row sits below the back row: enough to read the back row's corners. */
const ROW_STEP = 58
const COMPACT_BELOW = 600
const DEGREES_PER_CARD = 1.6
const DROP_PER_STEP = 0.6
/** Where the bots' seats end on a phone, measured from the top of the table. */
const COMPACT_SEATS_BOTTOM = 132

export interface Point {
  x: number
  y: number
}

/** A phone-sized table: bots sit in one row along the top and the hand may use two rows. */
export const isCompact = (width: number) => width < COMPACT_BELOW

/**
 * Room left at each side of the hand. The outer cards of a fan tilt outwards by about 20px,
 * so the wide margin keeps them inside the table's inner line.
 */
const edgeMargin = (width: number) => (isCompact(width) ? 8 : 48)

/** Horizontal distance between neighbouring cards: overlap more when the table is narrow. */
function cardGap(count: number, width: number): number {
  if (count <= 1) return 0
  const available = width - edgeMargin(width) * 2 - CARD_WIDTH
  return Math.min(MAX_GAP, available / (count - 1))
}

/** One row normally; two when a single row would hide the cards' corners. */
export function handRows(count: number, width: number): 1 | 2 {
  return count > 1 && cardGap(count, width) < MIN_GAP ? 2 : 1
}

function layoutRow(count: number, width: number, y: number): Point[] {
  const gap = cardGap(count, width)
  const start = (width - (gap * (count - 1) + CARD_WIDTH)) / 2
  return Array.from({ length: count }, (_, index) => ({ x: start + index * gap, y }))
}

/** Top-left corner of each card, in hand order. In two rows, the later cards form the front row. */
export function layoutHand(count: number, width: number): Point[] {
  if (handRows(count, width) === 1) return layoutRow(count, width, 0)
  const back = Math.ceil(count / 2)
  return [...layoutRow(back, width, 0), ...layoutRow(count - back, width, ROW_STEP)]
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

/** The slot a dragged card lands in, from where its top-left corner is. */
export function dropIndex(point: Point, count: number, width: number): number {
  const positions = layoutHand(count, width)
  const distance = (slot: Point) => Math.hypot(slot.x - point.x, slot.y - point.y)
  let nearest = 0
  positions.forEach((position, index) => {
    if (distance(position) < distance(positions[nearest]!)) nearest = index
  })
  return nearest
}

/** Where the hand and the pile sit for a table of this size. */
export function tableMetrics(width: number, height: number, handCount: number) {
  const compact = isCompact(width)
  const handHeight = CARD_HEIGHT + (handRows(handCount, width) - 1) * ROW_STEP
  if (!compact) {
    const handY = height - CARD_HEIGHT - 50
    return { compact, handHeight, handY, pileY: height / 2 - CARD_HEIGHT / 2 - 12 }
  }
  const handY = height - handHeight - 10
  // The pile sits midway between the bots and the hand, and may tuck under the hand if space is short.
  const midway = (COMPACT_SEATS_BOTTOM + handY) / 2 - CARD_HEIGHT / 2
  const pileY = Math.min(Math.max(COMPACT_SEATS_BOTTOM - 16, midway), handY - 40)
  return { compact, handHeight, handY, pileY }
}
