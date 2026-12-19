import { useCallback } from 'react'
import type { FederatedPointerEvent, Graphics, TextStyleOptions } from 'pixi.js'
import { rankLabel, suitSymbol, type Card } from '@big-two/shared'
import { CARD_HEIGHT, CARD_WIDTH } from './layout'

const RED = '#c0392b'
const BLACK = '#1d1d1f'
const GOLD = 0xe0b84f
const SELECTED_LIFT = 20

// Styles live outside the components so Pixi doesn't rebuild text textures on every render.
const cornerStyle = (fill: string): TextStyleOptions => ({
  fontFamily: 'Georgia, serif',
  fontSize: 20,
  fontWeight: 'bold',
  fill,
})
const CORNER_STYLES = { red: cornerStyle(RED), black: cornerStyle(BLACK) }
const PIP_STYLES = {
  red: { ...cornerStyle(RED), fontSize: 38 },
  black: { ...cornerStyle(BLACK), fontSize: 38 },
}

const isRed = (card: Card) => card.suit === 'D' || card.suit === 'H'

interface CardFaceProps {
  card: Card
  x: number
  y: number
  selected?: boolean
  dragging?: boolean
  onPointerDown?: (event: FederatedPointerEvent) => void
  onPointerUp?: (event: FederatedPointerEvent) => void
}

/** One face-up card. Selected cards lift up and get a gold edge. */
export function CardFace({
  card,
  x,
  y,
  selected = false,
  dragging = false,
  ...handlers
}: CardFaceProps) {
  const color = isRed(card) ? 'red' : 'black'
  const interactive = Boolean(handlers.onPointerDown)

  const draw = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      graphics
        .roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 8)
        .fill(0xfdfbf5)
        .stroke({ width: selected ? 3 : 1, color: selected ? GOLD : 0x555555 })
    },
    [selected],
  )

  return (
    <pixiContainer
      x={x}
      y={y - (selected ? SELECTED_LIFT : 0)}
      alpha={dragging ? 0.85 : 1}
      eventMode={interactive ? 'static' : 'passive'}
      cursor={interactive ? 'grab' : 'default'}
      onPointerDown={handlers.onPointerDown}
      onPointerUp={handlers.onPointerUp}
      onPointerUpOutside={handlers.onPointerUp}
    >
      <pixiGraphics draw={draw} />
      <pixiText text={rankLabel(card.rank)} style={CORNER_STYLES[color]} x={7} y={5} />
      <pixiText text={suitSymbol(card.suit)} style={CORNER_STYLES[color]} x={7} y={27} />
      <pixiText
        text={suitSymbol(card.suit)}
        style={PIP_STYLES[color]}
        anchor={0.5}
        x={CARD_WIDTH / 2 + 6}
        y={CARD_HEIGHT / 2 + 10}
      />
    </pixiContainer>
  )
}

const drawBack = (graphics: Graphics) => {
  graphics.clear()
  graphics
    .roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 8)
    .fill(0x1f3a68)
    .stroke({ width: 2, color: 0xf4f1e8 })
    .roundRect(8, 8, CARD_WIDTH - 16, CARD_HEIGHT - 16, 4)
    .stroke({ width: 2, color: GOLD })
}

/** A face-down card, for the bots' hands. */
export function CardBack({ x, y }: { x: number; y: number }) {
  return <pixiGraphics x={x} y={y} draw={drawBack} />
}
