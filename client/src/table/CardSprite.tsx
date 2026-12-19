import { useCallback, useRef, useState } from 'react'
import { useTick } from '@pixi/react'
import type { Container, FederatedPointerEvent, Graphics, TextStyleOptions, Ticker } from 'pixi.js'
import { rankLabel, type Card } from '@big-two/shared'
import { CARD_HEIGHT, CARD_WIDTH } from './layout'
import { drawSuit } from './suits'

const EDGE = 0x8a6a3a
const FACE = 0xfbf4e2
const RED = 0xb0141f
const BLACK = 0x1b1715
const GOLD = 0xffd46b
const BRASS = 0xd8a650
const BACK = 0x0f4f44
const RADIUS = 9
const SELECTED_LIFT = 24
const FACE_RANKS = new Set([11, 12, 13])
const GLIDE_MS = 70
const REDUCED_MOTION =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Styles live outside the components so Pixi doesn't rebuild text textures on every render.
const rankStyle = (fill: number, fontSize: number): TextStyleOptions => ({
  fontFamily: "'Playfair Display', Georgia, serif",
  fontWeight: '900',
  fontSize,
  fill,
})
const CORNER_STYLES = { red: rankStyle(RED, 22), black: rankStyle(BLACK, 22) }
const FACE_STYLES = { red: rankStyle(RED, 44), black: rankStyle(BLACK, 44) }

const isRed = (card: Card) => card.suit === 'D' || card.suit === 'H'

/** A soft contact shadow, then the card body with its ink outline. */
function drawBody(graphics: Graphics, fill: number, outline: { width: number; color: number }) {
  graphics
    .roundRect(2, 6, CARD_WIDTH, CARD_HEIGHT, RADIUS)
    .fill({ color: 0x000000, alpha: 0.35 })
    .roundRect(0, 2, CARD_WIDTH, CARD_HEIGHT, RADIUS)
    .fill(0xcdbb93)
    .roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, RADIUS)
    .fill(fill)
    .stroke({ ...outline, alignment: 1 })
}

interface CardFaceProps {
  card: Card
  x: number
  y: number
  rotation?: number
  selected?: boolean
  dragging?: boolean
  /** Glide to a new spot instead of jumping, for cards in your hand. */
  glide?: boolean
  onPointerDown?: (event: FederatedPointerEvent) => void
  onPointerUp?: (event: FederatedPointerEvent) => void
}

/** One face-up card. Selected cards lift and get a gold edge. Rotates around its bottom middle. */
export function CardFace({
  card,
  x,
  y,
  rotation = 0,
  selected = false,
  dragging = false,
  glide = false,
  ...handlers
}: CardFaceProps) {
  const color = isRed(card) ? 'red' : 'black'
  const suitColor = isRed(card) ? RED : BLACK
  const interactive = Boolean(handlers.onPointerDown)
  const isFace = FACE_RANKS.has(card.rank)

  const draw = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      if (selected) {
        graphics
          .roundRect(-5, -5, CARD_WIDTH + 10, CARD_HEIGHT + 10, RADIUS + 4)
          .fill({ color: GOLD, alpha: 0.3 })
      }
      drawBody(graphics, FACE, selected ? { width: 3, color: GOLD } : { width: 1, color: EDGE })
      graphics
        .roundRect(4, 4, CARD_WIDTH - 8, CARD_HEIGHT - 8, RADIUS - 4)
        .stroke({ width: 1, color: BRASS, alpha: 0.3 })
      drawSuit(graphics, card.suit, 16, 44, 14, suitColor)
      drawSuit(graphics, card.suit, CARD_WIDTH - 16, CARD_HEIGHT - 44, 14, suitColor)
      if (isFace) {
        // Court cards get a framed panel instead of a big pip.
        graphics
          .roundRect(24, 22, CARD_WIDTH - 48 + 12, CARD_HEIGHT - 44, 6)
          .fill(0xf6ead0)
          .stroke({ width: 1.5, color: BRASS })
      } else {
        drawSuit(graphics, card.suit, CARD_WIDTH / 2 + 4, CARD_HEIGHT / 2, 40, suitColor)
      }
    },
    [card.suit, isFace, selected, suitColor],
  )

  const target = {
    x: x + CARD_WIDTH / 2,
    y: y + CARD_HEIGHT - (selected ? SELECTED_LIFT : 0),
    rotation,
  }
  // Where the card first appears. After that the tick below moves it, so React never resets it.
  const [start] = useState(target)
  const containerRef = useRef<Container>(null)
  const { x: targetX, y: targetY, rotation: targetRotation } = target
  const settle = useCallback(
    (ticker: Ticker) => {
      const container = containerRef.current
      if (!container) return
      // A dragged card must stay under the pointer; everything else eases in.
      const step =
        glide && !dragging && !REDUCED_MOTION ? 1 - Math.exp(-ticker.deltaMS / GLIDE_MS) : 1
      container.x += (targetX - container.x) * step
      container.y += (targetY - container.y) * step
      container.rotation += (targetRotation - container.rotation) * step
    },
    [dragging, glide, targetRotation, targetX, targetY],
  )
  useTick(settle)

  return (
    <pixiContainer
      ref={containerRef}
      x={start.x}
      y={start.y}
      pivot={{ x: CARD_WIDTH / 2, y: CARD_HEIGHT }}
      rotation={start.rotation}
      scale={dragging ? 1.06 : 1}
      eventMode={interactive ? 'static' : 'passive'}
      cursor={interactive ? 'grab' : 'default'}
      onPointerDown={handlers.onPointerDown}
      onPointerUp={handlers.onPointerUp}
      onPointerUpOutside={handlers.onPointerUp}
    >
      <pixiGraphics draw={draw} />
      <pixiText
        text={rankLabel(card.rank)}
        style={CORNER_STYLES[color]}
        x={16}
        y={6}
        anchor={{ x: 0.5, y: 0 }}
      />
      <pixiText
        text={rankLabel(card.rank)}
        style={CORNER_STYLES[color]}
        x={CARD_WIDTH - 16}
        y={CARD_HEIGHT - 6}
        anchor={{ x: 0.5, y: 0 }}
        rotation={Math.PI}
      />
      {isFace && (
        <pixiText
          text={rankLabel(card.rank)}
          style={FACE_STYLES[color]}
          x={CARD_WIDTH / 2 + 6}
          y={CARD_HEIGHT / 2}
          anchor={0.5}
        />
      )}
    </pixiContainer>
  )
}

const LATTICE_STEP = 8

/** Deep jade with a gold-leaf lattice and a ring in the middle: the back of every card. */
function drawBack(graphics: Graphics) {
  graphics.clear()
  drawBody(graphics, BACK, { width: 1, color: 0x062a22 })
  const inset = 5
  for (let y = inset + LATTICE_STEP; y < CARD_HEIGHT - inset; y += LATTICE_STEP) {
    for (let x = inset + LATTICE_STEP; x < CARD_WIDTH - inset; x += LATTICE_STEP) {
      graphics.poly([x, y - 4, x + 4, y, x, y + 4, x - 4, y])
    }
  }
  graphics.stroke({ width: 1, color: BRASS, alpha: 0.35 })
  graphics
    .roundRect(inset, inset, CARD_WIDTH - inset * 2, CARD_HEIGHT - inset * 2, 4)
    .stroke({ width: 1, color: BRASS })
  graphics
    .circle(CARD_WIDTH / 2, CARD_HEIGHT / 2, 14)
    .fill(BACK)
    .stroke({ width: 1.5, color: BRASS })
    .circle(CARD_WIDTH / 2, CARD_HEIGHT / 2, 9)
    .stroke({ width: 1, color: BRASS })
}

/** A face-down card, for the bots' hands. */
export function CardBack({
  x,
  y,
  scale = 1,
  rotation = 0,
}: {
  x: number
  y: number
  scale?: number
  rotation?: number
}) {
  return (
    <pixiContainer x={x} y={y} scale={scale} rotation={rotation}>
      <pixiGraphics draw={drawBack} />
    </pixiContainer>
  )
}
