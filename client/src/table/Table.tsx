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
import { CARD_HEIGHT, CARD_WIDTH, layoutHand } from './layout'
import { useElementWidth } from './useElementWidth'

extend({ Container, Graphics, Text })

const TABLE_HEIGHT = 560
const HAND_Y = TABLE_HEIGHT - CARD_HEIGHT - 24
const PILE_Y = TABLE_HEIGHT / 2 - CARD_HEIGHT / 2 - 20
const PILE_MAX_WIDTH = 520
const SLIDE_IN_MS = 250

const NAME_STYLE: TextStyleOptions = {
  fontFamily: "'Avenir Next', 'Trebuchet MS', sans-serif",
  fontSize: 16,
  fill: '#f4f1e8',
}
const ACTIVE_NAME_STYLE: TextStyleOptions = { ...NAME_STYLE, fill: '#e0b84f', fontWeight: 'bold' }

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
  if (seat === 1) return { x: 40, y: TABLE_HEIGHT / 2 - CARD_HEIGHT }
  if (seat === 2) return { x: width / 2 - CARD_WIDTH / 2, y: 30 }
  return { x: width - CARD_WIDTH - 40, y: TABLE_HEIGHT / 2 - CARD_HEIGHT }
}

interface OpponentProps {
  name: string
  cardCount: number
  active: boolean
  position: { x: number; y: number }
}

function Opponent({ name, cardCount, active, position }: OpponentProps) {
  const stack = Math.min(cardCount, 3)
  return (
    <pixiContainer x={position.x} y={position.y}>
      {Array.from({ length: stack }, (_, index) => (
        <CardBack key={index} x={index * 4} y={index * 4} />
      ))}
      <pixiText
        text={`${name} · ${cardCount}`}
        style={active ? ACTIVE_NAME_STYLE : NAME_STYLE}
        y={CARD_HEIGHT + 14}
      />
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
        <pixiText text={label} style={NAME_STYLE} x={positions[0]!.x} y={CARD_HEIGHT + 8} />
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
        return (
          <CardFace
            key={id}
            card={card}
            x={isDragged ? dragged.x : positions[index]!.x}
            y={0}
            selected={selected.includes(id)}
            dragging={isDragged}
            onPointerDown={(event) => press(id, index, event)}
            onPointerUp={release}
          />
        )
      })}
    </pixiContainer>
  )
}
