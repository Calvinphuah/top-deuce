import { cardId, cardLabel, fullDeck, shuffle, sortHand, type Card, type CardId } from './cards'
import { beats, classify, type Combo } from './combos'

export type BotLevel = 'normal' | 'hard'

export interface Seat {
  name: string
  isBot: boolean
  level: BotLevel | null
  hand: Card[]
}

export interface Play {
  seat: number
  combo: Combo
}

export interface GameState {
  id: string
  seats: Seat[]
  turn: number
  lastPlay: Play | null
  passesInRow: number
  /** Seats that have passed since the last play, in order. Kept after the table clears, until someone plays. */
  passed: number[]
  firstMove: boolean
  winner: number | null
  log: string[]
}

export type Move = { type: 'play'; cards: CardId[] } | { type: 'pass' }

export type MoveResult = { ok: true; state: GameState } | { ok: false; error: string }

export interface PlayerView {
  gameId: string
  seat: number
  hand: Card[]
  others: { seat: number; name: string; cardCount: number }[]
  turn: number
  lastPlay: Play | null
  /** True until the opening play, which must include the 3 of diamonds. */
  firstMove: boolean
  /** Seats that have passed since the last play, in the order they passed. */
  passed: number[]
  winner: number | null
  scores: number[] | null
  log: string[]
}

const SEAT_COUNT = 4
const BOT_NAMES = ['Mei', 'Jun', 'Ling']
const THREE_OF_DIAMONDS = '3D'

const nextSeat = (seat: number) => (seat + 1) % SEAT_COUNT

export function newGame(id: string, seed: number, botLevel: BotLevel): GameState {
  const deck = shuffle(fullDeck(), seed)
  const seats: Seat[] = [0, 1, 2, 3].map((seat) => ({
    name: seat === 0 ? 'You' : BOT_NAMES[seat - 1]!,
    isBot: seat !== 0,
    level: seat === 0 ? null : botLevel,
    hand: sortHand(deck.slice(seat * 13, seat * 13 + 13)),
  }))
  const turn = seats.findIndex((seat) =>
    seat.hand.some((card) => cardId(card) === THREE_OF_DIAMONDS),
  )
  return {
    id,
    seats,
    turn,
    lastPlay: null,
    passesInRow: 0,
    passed: [],
    firstMove: true,
    winner: null,
    log: [],
  }
}

function checkTurn(state: GameState, seat: number): string | null {
  if (state.winner !== null) return 'Game is over'
  if (state.turn !== seat) return 'Not your turn'
  return null
}

/** Shared by applyMove and legalMoves so the two can never disagree. */
function checkPlay(
  state: GameState,
  seat: number,
  ids: CardId[],
): { combo: Combo } | { error: string } {
  const turnError = checkTurn(state, seat)
  if (turnError) return { error: turnError }

  const hand = state.seats[seat]!.hand
  const picked = ids.map((id) => hand.find((card) => cardId(card) === id))
  if (new Set(ids).size !== ids.length || picked.some((card) => !card)) {
    return { error: "You don't have those cards" }
  }

  const combo = classify(picked as Card[])
  if (!combo) return { error: 'Not a valid combo' }
  if (state.firstMove && !ids.includes(THREE_OF_DIAMONDS))
    return { error: 'First play must include 3♦' }
  if (state.lastPlay) {
    if (combo.size !== state.lastPlay.combo.size)
      return { error: 'Must play the same number of cards' }
    if (!beats(combo, state.lastPlay.combo)) return { error: "Doesn't beat the last play" }
  }
  return { combo }
}

export function applyMove(state: GameState, seat: number, move: Move): MoveResult {
  const name = state.seats[seat]?.name ?? '?'

  if (move.type === 'pass') {
    const turnError = checkTurn(state, seat)
    if (turnError) return { ok: false, error: turnError }
    if (!state.lastPlay) return { ok: false, error: 'You must play when leading' }

    const passesInRow = state.passesInRow + 1
    const everyoneElsePassed = passesInRow === SEAT_COUNT - 1
    return {
      ok: true,
      state: {
        ...state,
        turn: nextSeat(seat),
        lastPlay: everyoneElsePassed ? null : state.lastPlay,
        passesInRow: everyoneElsePassed ? 0 : passesInRow,
        passed: [...state.passed, seat],
        log: [...state.log, `${name} passed`],
      },
    }
  }

  const checked = checkPlay(state, seat, move.cards)
  if ('error' in checked) return { ok: false, error: checked.error }

  const hand = state.seats[seat]!.hand.filter((card) => !move.cards.includes(cardId(card)))
  const seats = state.seats.map((current, index) =>
    index === seat ? { ...current, hand } : current,
  )
  return {
    ok: true,
    state: {
      ...state,
      seats,
      turn: hand.length === 0 ? seat : nextSeat(seat),
      lastPlay: { seat, combo: checked.combo },
      passesInRow: 0,
      passed: [],
      firstMove: false,
      winner: hand.length === 0 ? seat : null,
      log: [...state.log, `${name} played ${checked.combo.cards.map(cardLabel).join(' ')}`],
    },
  }
}

/** Every way to pick `size` items, keeping their order. */
export function subsets<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]]
  return items.flatMap((item, index) =>
    subsets(items.slice(index + 1), size - 1).map((rest) => [item, ...rest]),
  )
}

export function legalMoves(state: GameState, seat: number): Move[] {
  if (checkTurn(state, seat)) return []
  const ids = state.seats[seat]!.hand.map(cardId)
  const sizes = state.lastPlay ? [state.lastPlay.combo.size] : [1, 2, 3, 5]
  const plays: Move[] = sizes
    .flatMap((size) => subsets(ids, size))
    .filter((cards) => 'combo' in checkPlay(state, seat, cards))
    .map((cards) => ({ type: 'play', cards }))
  return state.lastPlay ? [...plays, { type: 'pass' }] : plays
}

/**
 * A play to suggest to someone who is stuck: the lowest one that is allowed right now,
 * or null when they can only pass. Leading, it suggests a single card.
 */
export function suggestPlay(
  hand: Card[],
  lastPlay: Play | null,
  firstMove: boolean,
): CardId[] | null {
  const size = lastPlay ? lastPlay.combo.size : 1
  const options = subsets(sortHand(hand), size)
    .filter((cards) => !firstMove || cards.some((card) => cardId(card) === THREE_OF_DIAMONDS))
    .flatMap((cards) => classify(cards) ?? [])
    .filter((combo) => !lastPlay || beats(combo, lastPlay.combo))
    .sort((a, b) => a.key - b.key)
  return options[0]?.cards.map(cardId) ?? null
}

/** Losers pay for the cards they hold; the winner collects everything they pay. */
export function scores(state: GameState): number[] {
  const penalties = state.seats.map((seat) => {
    const left = seat.hand.length
    if (left >= 13) return left * 3
    if (left >= 10) return left * 2
    return left
  })
  const pot = penalties.reduce((sum, penalty) => sum + penalty, 0)
  return penalties.map((penalty, seat) => (seat === state.winner ? pot : -penalty))
}

export function viewFor(state: GameState, seat: number): PlayerView {
  return {
    gameId: state.id,
    seat,
    hand: state.seats[seat]!.hand,
    others: state.seats
      .map((other, index) => ({ seat: index, name: other.name, cardCount: other.hand.length }))
      .filter((other) => other.seat !== seat),
    turn: state.turn,
    lastPlay: state.lastPlay,
    firstMove: state.firstMove,
    passed: state.passed,
    winner: state.winner,
    scores: state.winner === null ? null : scores(state),
    log: state.log,
  }
}
