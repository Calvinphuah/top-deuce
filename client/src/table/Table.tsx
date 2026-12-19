import { useCallback, useRef, useState } from 'react'
import { Application, extend, useTick } from '@pixi/react'
import {
  Container,
  Graphics,
  Text,
  type FederatedPointerEvent,
  type TextStyleOptions,
  type Ticker,
} from 'pixi.js'
import { cardId, type CardId, type Play, type PlayerView } from '@big-two/shared'
import { CardBack, CardFace } from './CardSprite'
import { beginDrag, finishDrag, followDrag, type DragState } from './drag'
import { CARD_HEIGHT, CARD_WIDTH, fanTilt, layoutHand } from './layout'
import { useElementWidth } from './useElementWidth'

extend({ Container, Graphics, Text })

const TABLE_HEIGHT = 560
const HAND_Y = TABLE_HEIGHT - CARD_HEIGHT - 50
const PILE_Y = TABLE_HEIGHT / 2 - CARD_HEIGHT / 2 - 20
const PILE_MAX_WIDTH = 520
const SLIDE_IN_MS = 250

const NAME_STYLE: TextStyleOptions = {
  fontFamily: "'Alegreya Sans', sans-serif",
  fontSize: 13,
  fontWeight: '700',
  letterSpacing: 1.5,
  fill: '#f1e2c4',
}
const ACTIVE_NAME_STYLE: TextStyleOptions = { ...NAME_STYLE, fill: '#ffd46b' }
const COUNT_STYLE: TextStyleOptions = { ...NAME_STYLE, fill: '#d9b06a' }
const PORTRAIT_STYLE: TextStyleOptions = {
  fontFamily: "'Noto Serif TC', 'Songti TC', serif",
  fontSize: 22,
  fontWeight: '900',
  fill: '#7a1218',
}
/** Each bot's name in Chinese, shown on its portrait plate. */
const PORTRAITS: Record<string, string> = { Mei: '美', Jun: '俊', Ling: '玲' }
const PORTRAIT_RADIUS = 23

export interface TableProps {
  view: PlayerView
  /** The human's card ids in the order they should be shown. */
  order: CardId[]
  selected: CardId[]
  onToggle: (id: CardId) => void
  onMove: (from: number, to: number) => void
}

/** The PixiJS canvas: bots around the edge, the last play in the middle, your hand at the bottom. */
export function Table(props: TableProps) {
  const parentRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(parentRef)

  return (
    <div ref={parentRef} style={{ width: '100%', height: TABLE_HEIGHT }} data-cy="table">
      <Application resizeTo={parentRef} backgroundAlpha={0} antialias>
        {width > 0 && <TableScene {...props} width={width} />}
      </Application>
    </div>
  )
}

function TableScene({
  view,
  order,
  selected,
  onToggle,
  onMove,
  width,
}: TableProps & { width: number }) {
  const nameOf = (seat: number) => view.others.find((other) => other.seat === seat)?.name ?? 'You'

  return (
    <pixiContainer>
      {view.others.map((other) => (
        <Opponent
          key={other.seat}
          name={other.name}
          cardCount={other.cardCount}
          active={view.turn === other.seat && view.winner === null}
          position={opponentPosition(other.seat, width)}
        />
      ))}
      {view.lastPlay && (
        <PlayedPile
          key={`${view.lastPlay.seat}:${view.lastPlay.combo.cards.map(cardId).join(',')}`}
          play={view.lastPlay}
          label={nameOf(view.lastPlay.seat)}
          from={
            view.lastPlay.seat === view.seat
              ? { x: width / 2, y: HAND_Y }
              : opponentPosition(view.lastPlay.seat, width)
          }
          width={width}
        />
      )}
      <Hand
        view={view}
        order={order}
        selected={selected}
        onToggle={onToggle}
        onMove={onMove}
        width={width}
      />
    </pixiContainer>
  )
}

/** Bots sit left (seat 1), top (seat 2) and right (seat 3). */
function opponentPosition(seat: number, width: number) {
  if (seat === 1) return { x: 70, y: TABLE_HEIGHT / 2 - CARD_HEIGHT + 10 }
  if (seat === 2) return { x: width / 2 - CARD_WIDTH / 2, y: 40 }
  return { x: width - CARD_WIDTH - 110, y: TABLE_HEIGHT / 2 - CARD_HEIGHT + 10 }
}

interface OpponentProps {
  name: string
  cardCount: number
  active: boolean
  position: { x: number; y: number }
}

function Opponent({ name, cardCount, active, position }: OpponentProps) {
  const stack = Math.min(cardCount, 5)
  const drawPlate = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      if (active) graphics.circle(0, 0, PORTRAIT_RADIUS + 10).fill({ color: 0xffc85a, alpha: 0.25 })
      graphics
        .circle(0, 3, PORTRAIT_RADIUS + 4)
        .fill({ color: 0x000000, alpha: 0.4 })
        .circle(0, 0, PORTRAIT_RADIUS + 4)
        .fill(active ? 0xffd46b : 0xc08d43)
        .circle(0, 0, PORTRAIT_RADIUS + 2)
        .fill(0x1c0809)
        .circle(0, 0, PORTRAIT_RADIUS)
        .fill(0xf1dcae)
    },
    [active],
  )

  return (
    <pixiContainer x={position.x} y={position.y}>
      {Array.from({ length: stack }, (_, index) => (
        <CardBack
          key={index}
          x={index * 9}
          y={0}
          scale={0.7}
          rotation={(index - stack / 2) * 0.04}
        />
      ))}
      <pixiContainer x={-6} y={CARD_HEIGHT * 0.7 + 34}>
        <pixiGraphics draw={drawPlate} />
        <pixiText text={PORTRAITS[name] ?? name[0] ?? '?'} style={PORTRAIT_STYLE} anchor={0.5} />
        <pixiText
          text={name.toUpperCase()}
          style={active ? ACTIVE_NAME_STYLE : NAME_STYLE}
          x={PORTRAIT_RADIUS + 12}
          y={-9}
        />
        <pixiText text={`${cardCount} cards`} style={COUNT_STYLE} x={PORTRAIT_RADIUS + 12} y={8} />
      </pixiContainer>
    </pixiContainer>
  )
}

interface PlayedPileProps {
  play: Play
  label: string
  from: { x: number; y: number }
  width: number
}

/** The last play, sliding in from the player who made it. Remounts per play via its key. */
function PlayedPile({ play, label, from, width }: PlayedPileProps) {
  const pileWidth = Math.min(width, PILE_MAX_WIDTH)
  const positions = layoutHand(play.combo.cards.length, pileWidth)
  const target = { x: (width - pileWidth) / 2, y: PILE_Y }
  // Fixed when the play arrives, so a window resize can't restart or misplace the slide.
  const [startOffset] = useState(() => ({ x: from.x - target.x, y: from.y - target.y }))
  const slideRef = useRef<Container>(null)
  const elapsed = useRef(0)

  // Moves the inner container directly instead of setting state, so React doesn't re-render every frame.
  const slideIn = useCallback(
    (ticker: Ticker) => {
      const slide = slideRef.current
      if (!slide || elapsed.current >= SLIDE_IN_MS) return
      elapsed.current = Math.min(SLIDE_IN_MS, elapsed.current + ticker.deltaMS)
      const remaining = (1 - elapsed.current / SLIDE_IN_MS) ** 3
      slide.position.set(startOffset.x * remaining, startOffset.y * remaining)
    },
    [startOffset],
  )
  useTick(slideIn)

  return (
    <pixiContainer x={target.x} y={target.y}>
      <pixiContainer ref={slideRef} x={startOffset.x} y={startOffset.y}>
        {play.combo.cards.map((card, index) => (
          <CardFace key={cardId(card)} card={card} x={positions[index]!.x} y={0} />
        ))}
        <pixiText
          text={label.toUpperCase()}
          style={COUNT_STYLE}
          x={positions[0]!.x}
          y={CARD_HEIGHT + 12}
        />
      </pixiContainer>
    </pixiContainer>
  )
}

interface HandProps {
  view: PlayerView
  order: CardId[]
  selected: CardId[]
  onToggle: (id: CardId) => void
  onMove: (from: number, to: number) => void
  width: number
}

/** Your cards. A short press selects a card; pressing and moving drags it to a new spot. */
function Hand({ view, order, selected, onToggle, onMove, width }: HandProps) {
  // The ref holds the live drag for the pointer handlers; state holds only what is drawn.
  const drag = useRef<DragState | null>(null)
  const [dragged, setDragged] = useState<{ id: CardId; x: number } | null>(null)
  const positions = layoutHand(order.length, width)
  const cardsById = new Map(view.hand.map((card) => [cardId(card), card]))

  function press(id: CardId, index: number, event: FederatedPointerEvent) {
    drag.current = beginDrag(id, index, event.global.x, positions[index]!.x)
  }

  function followPointer(event: FederatedPointerEvent) {
    if (!drag.current) return
    const next = followDrag(drag.current, event.global.x)
    if (next === drag.current) return
    drag.current = next
    setDragged({ id: next.id, x: next.x })
  }

  function release() {
    const current = drag.current
    drag.current = null
    setDragged(null)
    if (!current) return
    const result = finishDrag(current, order.length, width)
    if (result?.type === 'toggle') onToggle(result.id)
    if (result?.type === 'move') onMove(result.from, result.to)
  }

  // Draw the dragged card last so it passes over its neighbours.
  const drawOrder = dragged ? [...order.filter((id) => id !== dragged.id), dragged.id] : order

  return (
    <pixiContainer y={HAND_Y} eventMode="static" onGlobalPointerMove={followPointer}>
      {drawOrder.map((id) => {
        const card = cardsById.get(id)
        const index = order.indexOf(id)
        if (!card) return null
        const isDragged = dragged?.id === id
        const tilt = isDragged ? { y: 0, rotation: 0 } : fanTilt(index, order.length)
        return (
          <CardFace
            key={id}
            card={card}
            x={isDragged ? dragged.x : positions[index]!.x}
            y={tilt.y}
            rotation={tilt.rotation}
            selected={selected.includes(id)}
            dragging={isDragged}
            glide
            onPointerDown={(event) => press(id, index, event)}
            onPointerUp={release}
          />
        )
      })}
    </pixiContainer>
  )
}
