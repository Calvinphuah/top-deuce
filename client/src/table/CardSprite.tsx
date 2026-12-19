import { useCallback, useRef, useState } from 'react'
import { useTick } from '@pixi/react'
import type {
  Container,
  FederatedPointerEvent,
  Graphics,
  TextStyleOptions,
  Texture,
  Ticker,
} from 'pixi.js'
import { rankLabel, type Card } from '@big-two/shared'
import { CARD_HEIGHT, CARD_WIDTH } from './layout'
import { pipLayout } from './pips'
import { drawSuit } from './suits'

const EDGE = 0x1c1a2e
const FACE = 0xfbf6e6
const RED = 0xc8252c
const BLACK = 0x1c1a2e
const PICKED = 0xe9b62a
const BRASS = 0xf4ecd8
const BACK = 0x1f3f8f
const RADIUS = 9
/** The corner index is small and tucked in, leaving the middle for pips or a picture, as on a printed deck. */
const INDEX_X = 13
const INDEX_SUIT_Y = 37
const INDEX_SUIT_SIZE = 12
/** A court card's picture sits in a centred frame. */
const PICTURE = { x: 23, y: 9, width: 46, height: 112 }
/** Where the pips of a number card go: three columns, top row to bottom row. */
const PIPS = { columnGap: 18, top: 25, bottom: CARD_HEIGHT - 25 }

/** Pips are bigger than the corner suit, as on a printed deck; crowded cards get slightly smaller ones. */
function pipSize(count: number): number {
  if (count <= 3) return 25
  return count >= 9 ? 18 : 20
}
const SELECTED_LIFT = 24
const FACE_RANKS = new Set([11, 12, 13])
const GLIDE_MS = 70
const REDUCED_MOTION =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Styles live outside the components so Pixi doesn't rebuild text textures on every render.
const rankStyle = (fill: number, fontSize: number): TextStyleOptions => ({
  fontFamily: "'Abril Fatface', Georgia, serif",
  fontWeight: '900',
  fontSize,
  fill,
})
// The corner index is what you read in a fanned hand, so it is heavy and plain.
const indexStyle = (fill: number, fontSize: number): TextStyleOptions => ({
  fontFamily: "'Alegreya Sans', sans-serif",
  fontWeight: '800',
  fontSize,
  letterSpacing: -1.5,
  fill,
})
const INDEX_STYLES = { red: indexStyle(RED, 23), black: indexStyle(BLACK, 23) }
// "10" is the only two-character index, so it is set tighter to stay clear of the card's edge.
const TEN_STYLES = {
  red: { ...indexStyle(RED, 20), letterSpacing: -2.5 },
  black: { ...indexStyle(BLACK, 20), letterSpacing: -2.5 },
}
const FACE_STYLES = { red: rankStyle(RED, 44), black: rankStyle(BLACK, 44) }

const isRed = (card: Card) => card.suit === 'D' || card.suit === 'H'

/** An ace shows one large suit. The ace of spades is the deck's showpiece, so it gets an engraved look. */
function drawAce(graphics: Graphics, card: Card, color: number) {
  const cx = CARD_WIDTH / 2
  const cy = CARD_HEIGHT / 2
  if (card.suit !== 'S') {
    drawSuit(graphics, card.suit, cx, cy, 46, color)
    return
  }
  drawSuit(graphics, 'S', cx, cy, 70, color)
  drawSuit(graphics, 'S', cx, cy - 3, 50, FACE)
  drawSuit(graphics, 'S', cx, cy - 3, 43, color)
  drawSuit(graphics, 'D', cx, cy - 6, 15, FACE)
}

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
  /** How far a selected card rises. */
  lift?: number
  dragging?: boolean
  /** Glide to a new spot instead of jumping, for cards in your hand. */
  glide?: boolean
  /** The picture for a jack, queen or king. Without one the card shows a big letter. */
  art?: Texture | null
  onPointerDown?: (event: FederatedPointerEvent) => void
  onPointerUp?: (event: FederatedPointerEvent) => void
}

/** One face-up card. Selected cards lift and get a mustard edge. Rotates around its bottom middle. */
export function CardFace({
  card,
  x,
  y,
  rotation = 0,
  selected = false,
  lift = SELECTED_LIFT,
  dragging = false,
  glide = false,
  art = null,
  ...handlers
}: CardFaceProps) {
  const color = isRed(card) ? 'red' : 'black'
  const suitColor = isRed(card) ? RED : BLACK
  const interactive = Boolean(handlers.onPointerDown)
  const isFace = FACE_RANKS.has(card.rank)
  const indexTextStyle = (card.rank === 10 ? TEN_STYLES : INDEX_STYLES)[color]

  const draw = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      drawBody(graphics, FACE, selected ? { width: 4, color: PICKED } : { width: 1, color: EDGE })
      if (art) {
        // A thin ink frame; the picture itself is a sprite on top.
        graphics
          .rect(PICTURE.x - 1, PICTURE.y - 1, PICTURE.width + 2, PICTURE.height + 2)
          .fill(BLACK)
        return
      }
      if (isFace) {
        // Court cards get a framed panel instead of a big pip.
        graphics
          .roundRect(24, 16, CARD_WIDTH - 48, CARD_HEIGHT - 32, 6)
          .fill(0xf6ead0)
          .stroke({ width: 1.5, color: BRASS })
        return
      }
      const pips = pipLayout(card.rank)
      if (pips.length === 1) {
        drawAce(graphics, card, suitColor)
        return
      }
      const size = pipSize(pips.length)
      for (const pip of pips) {
        const pipX = CARD_WIDTH / 2 + pip.column * PIPS.columnGap
        const pipY = PIPS.top + pip.row * (PIPS.bottom - PIPS.top)
        drawSuit(graphics, card.suit, pipX, pipY, size, suitColor, pip.flipped)
      }
    },
    [art, card, isFace, selected, suitColor],
  )

  // The corner suits, drawn above a court card's picture.
  const drawIndex = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      drawSuit(graphics, card.suit, INDEX_X, INDEX_SUIT_Y, INDEX_SUIT_SIZE, suitColor)
      drawSuit(
        graphics,
        card.suit,
        CARD_WIDTH - INDEX_X,
        CARD_HEIGHT - INDEX_SUIT_Y,
        INDEX_SUIT_SIZE,
        suitColor,
        true,
      )
    },
    [card.suit, suitColor],
  )

  const target = {
    x: x + CARD_WIDTH / 2,
    y: y + CARD_HEIGHT - (selected ? lift : 0),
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
      {art && <pixiSprite texture={art} {...PICTURE} />}
      <pixiGraphics draw={drawIndex} />
      <pixiText
        text={rankLabel(card.rank)}
        style={indexTextStyle}
        x={INDEX_X}
        y={2}
        anchor={{ x: 0.5, y: 0 }}
      />
      <pixiText
        text={rankLabel(card.rank)}
        style={indexTextStyle}
        x={CARD_WIDTH - INDEX_X}
        y={CARD_HEIGHT - 2}
        anchor={{ x: 0.5, y: 0 }}
        rotation={Math.PI}
      />
      {isFace && !art && (
        <pixiText
          text={rankLabel(card.rank)}
          style={FACE_STYLES[color]}
          x={CARD_WIDTH / 2}
          y={CARD_HEIGHT / 2}
          anchor={0.5}
        />
      )}
    </pixiContainer>
  )
}

const LATTICE_STEP = 8

/** Royal blue with a cream lattice and a ring in the middle: the back of every card. */
function drawBack(graphics: Graphics) {
  graphics.clear()
  drawBody(graphics, BACK, { width: 1, color: EDGE })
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

/** The shadow and edge under a picture back. */
function drawBackBase(graphics: Graphics) {
  graphics.clear()
  drawBody(graphics, FACE, { width: 1, color: EDGE })
}

/** A face-down card, for the bots' hands. Drawn in code until the deck's picture has loaded. */
export function CardBack({
  x,
  y,
  scale = 1,
  rotation = 0,
  art = null,
}: {
  x: number
  y: number
  scale?: number
  rotation?: number
  art?: Texture | null
}) {
  return (
    <pixiContainer x={x} y={y} scale={scale} rotation={rotation}>
      <pixiGraphics draw={art ? drawBackBase : drawBack} />
      {art && (
        <pixiSprite texture={art} x={3} y={3} width={CARD_WIDTH - 6} height={CARD_HEIGHT - 6} />
      )}
    </pixiContainer>
  )
}
