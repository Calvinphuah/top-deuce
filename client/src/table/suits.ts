import type { Graphics } from 'pixi.js'
import type { Suit } from '@big-two/shared'

/**
 * Draws one suit symbol as vector paths, centred on (cx, cy) and about `size` tall.
 * The spade has a sharp tip and the club three separate lobes, so the two never look alike.
 */
export function drawSuit(
  graphics: Graphics,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  color: number,
  flipped = false,
) {
  const s = size
  // Vertical reach: negative draws the symbol upside down.
  const v = flipped ? -size : size
  if (suit === 'D') {
    graphics
      .poly([cx, cy - s / 2, cx + s * 0.38, cy, cx, cy + s / 2, cx - s * 0.38, cy])
      .fill(color)
    return
  }
  if (suit === 'H') {
    graphics
      .moveTo(cx, cy + v * 0.47)
      .bezierCurveTo(cx - s * 0.62, cy, cx - s * 0.5, cy - v * 0.6, cx, cy - v * 0.24)
      .bezierCurveTo(cx + s * 0.5, cy - v * 0.6, cx + s * 0.62, cy, cx, cy + v * 0.47)
      .fill(color)
    return
  }
  if (suit === 'S') {
    graphics
      .moveTo(cx, cy - v * 0.5)
      .bezierCurveTo(
        cx - s * 0.1,
        cy - v * 0.28,
        cx - s * 0.54,
        cy - v * 0.08,
        cx - s * 0.46,
        cy + v * 0.16,
      )
      .bezierCurveTo(cx - s * 0.4, cy + v * 0.36, cx - s * 0.14, cy + v * 0.34, cx, cy + v * 0.12)
      .bezierCurveTo(
        cx + s * 0.14,
        cy + v * 0.34,
        cx + s * 0.4,
        cy + v * 0.36,
        cx + s * 0.46,
        cy + v * 0.16,
      )
      .bezierCurveTo(cx + s * 0.54, cy - v * 0.08, cx + s * 0.1, cy - v * 0.28, cx, cy - v * 0.5)
      .fill(color)
  } else {
    const r = s * 0.19
    graphics
      .circle(cx, cy - v * 0.27, r)
      .circle(cx - s * 0.26, cy + v * 0.05, r)
      .circle(cx + s * 0.26, cy + v * 0.05, r)
      .circle(cx, cy - v * 0.04, r * 0.5)
      .fill(color)
  }
  // Spades and clubs share a flared stem.
  graphics
    .poly([cx, cy - v * 0.02, cx + s * 0.16, cy + v * 0.5, cx - s * 0.16, cy + v * 0.5])
    .fill(color)
}
