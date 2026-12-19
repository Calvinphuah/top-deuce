import { useCallback, useRef, useState } from 'react'
import { Application, extend, useTick } from '@pixi/react'
import {
  Container,
  Graphics,
  Sprite,
  Text,
  type FederatedPointerEvent,
  type TextStyleOptions,
  type Ticker,
} from 'pixi.js'
import { cardId, type CardId, type Play, type PlayerView } from '@big-two/shared'
import { CardBack, CardFace } from './CardSprite'
import { courtArt, useDeckArt, type DeckArt } from './decks'
import { beginDrag, finishDrag, followDrag, type DragState } from './drag'
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  fanTilt,
  handRows,
  isCompact,
  layoutHand,
  tableMetrics,
  type Point,
} from './layout'
import { pileJitter, playKey, usePile } from './pile'
import { useElementSize } from './useElementSize'

extend({ Container, Graphics, Sprite, Text })

const TABLE_HEIGHT = 560
/** A phone table fills the space it is given, but never gets too short to hold two rows of cards. */
const COMPACT_MIN_HEIGHT = 430
const PILE_MAX_WIDTH = 520
const SLIDE_IN_MS = 250

const INK = 0x1c1a2e
const CREAM = 0xfbf6e6
const MUSTARD = 0xe9b62a
const NAME_STYLE: TextStyleOptions = {
  fontFamily: "'Alegreya Sans', sans-serif",
  fontSize: 17,
  fontWeight: '800',
  fill: INK,
}
const COUNT_STYLE: TextStyleOptions = {
  ...NAME_STYLE,
  fontSize: 15,
  fontWeight: '700',
  fill: 0x5d5770,
}
const INITIAL_STYLE: TextStyleOptions = { ...NAME_STYLE, fontSize: 15, fontWeight: '900' }
const PASS_STYLE: TextStyleOptions = { ...NAME_STYLE, fontSize: 18, fontWeight: '900', fill: CREAM }
const PILE_LABEL_STYLE: TextStyleOptions = { ...NAME_STYLE, fontSize: 16, fill: 0xf4ecd8 }
/** The name tag under each bot's cards. The phone one is narrower and shows only the count. */
const TAG = { x: -22, y: -18, width: 168, height: 36 }
const COMPACT_TAG = { x: -18, y: -16, width: 106, height: 32 }
const FLAT = { y: 0, rotation: 0 }
/** In two rows the front row hides part of the back row, so picked cards rise further. */
const TWO_ROW_LIFT = 36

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
  const size = useElementSize(parentRef)
  const art = useDeckArt()
  const compact = isCompact(size.width)
  const height = compact ? Math.max(size.height, COMPACT_MIN_HEIGHT) : TABLE_HEIGHT

  return (
    <div
      ref={parentRef}
      style={{ width: '100%', height: compact ? '100%' : TABLE_HEIGHT }}
      data-cy="table"
    >
      <Application
        resizeTo={parentRef}
        backgroundAlpha={0}
        antialias
        autoDensity
        resolution={window.devicePixelRatio}
      >
        {size.width > 0 && <TableScene {...props} art={art} width={size.width} height={height} />}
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
  art,
  width,
  height,
}: TableProps & { art: DeckArt | null; width: number; height: number }) {
  const nameOf = (seat: number) => view.others.find((other) => other.seat === seat)?.name ?? 'You'
  const pile = usePile(view.gameId, view.lastPlay)
  const { compact, handY, pileY } = tableMetrics(width, height, order.length)
  const seatOf = (seat: number) => opponentPosition(seat, width, compact)

  return (
    <pixiContainer>
      {view.others.map((other) => (
        <Opponent
          key={other.seat}
          name={other.name}
          cardCount={other.cardCount}
          active={view.turn === other.seat && view.winner === null}
          passed={view.passed.includes(other.seat)}
          position={seatOf(other.seat)}
          compact={compact}
          art={art}
        />
      ))}
      {pile.map((play, index) => (
        <PlayedPile
          key={playKey(play)}
          play={play}
          label={index === pile.length - 1 ? nameOf(play.seat) : null}
          from={play.seat === view.seat ? { x: width / 2, y: handY } : seatOf(play.seat)}
          width={width}
          y={pileY}
          art={art}
        />
      ))}
      <Hand
        view={view}
        order={order}
        selected={selected}
        onToggle={onToggle}
        onMove={onMove}
        width={width}
        y={handY}
        art={art}
      />
    </pixiContainer>
  )
}

/** Bots sit left (seat 1), top (seat 2) and right (seat 3). On a phone they share one row along the top. */
function opponentPosition(seat: number, width: number, compact: boolean): Point {
  if (compact) {
    const seatWidth = COMPACT_TAG.width
    if (seat === 1) return { x: 10, y: 14 }
    if (seat === 2) return { x: (width - seatWidth) / 2, y: 14 }
    return { x: width - seatWidth - 10, y: 14 }
  }
  if (seat === 1) return { x: 70, y: TABLE_HEIGHT / 2 - CARD_HEIGHT + 10 }
  if (seat === 2) return { x: width / 2 - CARD_WIDTH / 2, y: 26 }
  return { x: width - CARD_WIDTH - 110, y: TABLE_HEIGHT / 2 - CARD_HEIGHT + 10 }
}

/** A stamp across a bot's cards when it has passed. */
function drawPassBadge(graphics: Graphics) {
  graphics.clear()
  graphics
    .roundRect(-37, -13, 74, 32, 16)
    .fill(INK)
    .roundRect(-37, -16, 74, 32, 16)
    .fill(0xc8252c)
    .stroke({ width: 2.5, color: INK })
}

interface OpponentProps {
  name: string
  cardCount: number
  active: boolean
  /** Has passed since the last play. */
  passed: boolean
  position: Point
  compact: boolean
  art: DeckArt | null
}

function Opponent({ name, cardCount, active, passed, position, compact, art }: OpponentProps) {
  const tag = compact ? COMPACT_TAG : TAG
  const scale = compact ? 0.55 : 0.7
  const step = compact ? 13 : 16
  const stack = Math.min(cardCount, compact ? 3 : 5)
  const stackWidth = (stack - 1) * step + CARD_WIDTH * scale
  // On a phone the seat is as wide as its tag; otherwise the tag centres under the cards.
  const seatWidth = compact ? tag.width : stackWidth
  // The tag turns mustard when it is this bot's turn.
  const drawTag = useCallback(
    (graphics: Graphics) => {
      graphics.clear()
      graphics
        .roundRect(tag.x, tag.y + 3, tag.width, tag.height, tag.height / 2)
        .fill(INK)
        .roundRect(tag.x, tag.y, tag.width, tag.height, tag.height / 2)
        .fill(active ? MUSTARD : CREAM)
        .stroke({ width: 2.5, color: INK })
        .circle(0, 0, tag.height / 2 - 5)
        .fill(active ? CREAM : MUSTARD)
        .stroke({ width: 2, color: INK })
    },
    [active, tag],
  )

  return (
    <pixiContainer x={position.x} y={position.y}>
      <pixiContainer x={(seatWidth - stackWidth) / 2}>
        {Array.from({ length: stack }, (_, index) => (
          <CardBack key={index} x={index * step} y={0} scale={scale} art={art?.back} />
        ))}
      </pixiContainer>
      {passed && (
        <pixiContainer x={seatWidth / 2} y={(CARD_HEIGHT * scale) / 2} rotation={-0.1}>
          <pixiGraphics draw={drawPassBadge} />
          <pixiText text="Pass" style={PASS_STYLE} anchor={0.5} />
        </pixiContainer>
      )}
      <pixiContainer
        x={seatWidth / 2 - (tag.x + tag.width / 2)}
        y={CARD_HEIGHT * scale + 12 - tag.y}
      >
        <pixiGraphics draw={drawTag} />
        <pixiText text={name[0] ?? '?'} style={INITIAL_STYLE} anchor={0.5} />
        <pixiText text={name} style={NAME_STYLE} x={tag.height / 2 + 2} anchor={{ x: 0, y: 0.5 }} />
        <pixiText
          text={compact ? String(cardCount) : `${cardCount} cards`}
          style={COUNT_STYLE}
          x={tag.x + tag.width - 13}
          anchor={{ x: 1, y: 0.5 }}
        />
      </pixiContainer>
    </pixiContainer>
  )
}

interface PlayedPileProps {
  play: Play
  /** Who played it, shown only under the top play. */
  label: string | null
  from: Point
  width: number
  /** Top of the pile. */
  y: number
  art: DeckArt | null
}

/**
 * One play on the pile. It slides in from the player who made it, then lands with a small
 * fixed nudge and turn so plays stack like cards tossed on a table. Remounts per play via its key.
 */
function PlayedPile({ play, label, from, width, y, art }: PlayedPileProps) {
  const pileWidth = Math.min(width, PILE_MAX_WIDTH)
  const positions = layoutHand(play.combo.cards.length, pileWidth)
  const jitter = pileJitter(playKey(play))
  const centre = { x: width / 2 + jitter.x, y: y + CARD_HEIGHT / 2 + jitter.y }
  // Fixed when the play arrives, so a window resize can't restart or misplace the slide.
  const [startOffset] = useState(() => ({ x: from.x - centre.x, y: from.y - centre.y }))
  const slideRef = useRef<Container>(null)
  const elapsed = useRef(0)

  // Moves the container directly instead of setting state, so React doesn't re-render every frame.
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
    <pixiContainer x={centre.x} y={centre.y}>
      <pixiContainer ref={slideRef} x={startOffset.x} y={startOffset.y}>
        <pixiContainer rotation={jitter.rotation} pivot={{ x: pileWidth / 2, y: CARD_HEIGHT / 2 }}>
          {play.combo.cards.map((card, index) => (
            <CardFace
              key={cardId(card)}
              card={card}
              x={positions[index]!.x}
              y={0}
              art={courtArt(art, card.rank)}
            />
          ))}
        </pixiContainer>
        {label && (
          <pixiText
            text={`${label} played`}
            style={PILE_LABEL_STYLE}
            anchor={{ x: 0.5, y: 0 }}
            y={CARD_HEIGHT / 2 + 14 - jitter.y}
          />
        )}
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
  /** Top of the hand. */
  y: number
  art: DeckArt | null
}

/** Your cards. A short press selects a card; pressing and moving drags it to a new spot. */
function Hand({ view, order, selected, onToggle, onMove, width, y, art }: HandProps) {
  // The ref holds the live drag for the pointer handlers; state holds only what is drawn.
  const drag = useRef<DragState | null>(null)
  const [dragged, setDragged] = useState<{ id: CardId; x: number; y: number } | null>(null)
  const positions = layoutHand(order.length, width)
  // Two rows on a phone lie flat; a single row fans out like a held hand.
  const fanned = handRows(order.length, width) === 1
  const cardsById = new Map(view.hand.map((card) => [cardId(card), card]))

  function press(id: CardId, index: number, event: FederatedPointerEvent) {
    drag.current = beginDrag(id, index, event.global, positions[index]!)
  }

  function followPointer(event: FederatedPointerEvent) {
    if (!drag.current) return
    const next = followDrag(drag.current, event.global)
    if (next === drag.current) return
    drag.current = next
    setDragged({ id: next.id, x: next.x, y: next.y })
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
    <pixiContainer y={y} eventMode="static" onGlobalPointerMove={followPointer}>
      {drawOrder.map((id) => {
        const card = cardsById.get(id)
        const index = order.indexOf(id)
        if (!card) return null
        const isDragged = dragged?.id === id
        const tilt = isDragged || !fanned ? FLAT : fanTilt(index, order.length)
        const position = isDragged ? dragged : positions[index]!
        return (
          <CardFace
            key={id}
            card={card}
            x={position.x}
            y={position.y + tilt.y}
            rotation={tilt.rotation}
            selected={selected.includes(id)}
            lift={fanned ? undefined : TWO_ROW_LIFT}
            dragging={isDragged}
            glide
            art={courtArt(art, card.rank)}
            onPointerDown={(event) => press(id, index, event)}
            onPointerUp={release}
          />
        )
      })}
    </pixiContainer>
  )
}
