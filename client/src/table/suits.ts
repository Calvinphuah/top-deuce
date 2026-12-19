import type { Graphics } from 'pixi.js'
import type { Suit } from '@big-two/shared'

/** Draws one suit symbol as vector paths, centred on (cx, cy) and about `size` tall. */
export function drawSuit(
  graphics: Graphics,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  color: number,
) {
  const s = size
  if (suit === 'D') {
    graphics
      .poly([cx, cy - s / 2, cx + s * 0.38, cy, cx, cy + s / 2, cx - s * 0.38, cy])
      .fill(color)
    return
  }
  if (suit === 'H') {
    graphics
      .moveTo(cx, cy + s * 0.45)
      .bezierCurveTo(cx - s * 0.62, cy, cx - s * 0.5, cy - s * 0.58, cx, cy - s * 0.22)
      .bezierCurveTo(cx + s * 0.5, cy - s * 0.58, cx + s * 0.62, cy, cx, cy + s * 0.45)
      .fill(color)
    return
  }
  if (suit === 'S') {
    graphics
      .moveTo(cx, cy - s * 0.5)
      .bezierCurveTo(cx - s * 0.62, cy - s * 0.02, cx - s * 0.45, cy + s * 0.42, cx, cy + s * 0.16)
      .bezierCurveTo(cx + s * 0.45, cy + s * 0.42, cx + s * 0.62, cy - s * 0.02, cx, cy - s * 0.5)
      .fill(color)
  } else {
    const r = s * 0.21
    graphics
      .circle(cx, cy - s * 0.24, r)
      .circle(cx - s * 0.23, cy + s * 0.04, r)
      .circle(cx + s * 0.23, cy + s * 0.04, r)
      .circle(cx, cy - s * 0.02, r * 0.7)
      .fill(color)
  }
  // Spades and clubs share a flared stem.
  graphics
    .poly([cx, cy + s * 0.02, cx + s * 0.17, cy + s * 0.5, cx - s * 0.17, cy + s * 0.5])
    .fill(color)
}
