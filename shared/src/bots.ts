import { cardValue, parseCard, type Card } from './cards'
import { classify, type Combo } from './combos'
import { legalMoves, type GameState, type Move } from './game'

const TWO = 15
/** An opponent with this many cards or fewer could win soon, so the bot stops saving cards. */
const DANGER_CARD_COUNT = 3

interface Option {
  move: Move & { type: 'play' }
  combo: Combo
}

function playOptions(state: GameState, seat: number): Option[] {
  return legalMoves(state, seat).flatMap((move) => {
    if (move.type !== 'play') return []
    const combo = classify(move.cards.map(parseCard))
    return combo ? [{ move, combo }] : []
  })
}

const highestValue = (cards: Card[]) => Math.max(...cards.map(cardValue))
const byKey = (a: Option, b: Option) => a.combo.key - b.combo.key
const hasTwo = (option: Option) => option.combo.cards.some((card) => card.rank === TWO)

/** True when a single/pair/triple uses only part of a group of same-number cards in the hand. */
function breaksGroup(option: Option, hand: Card[]): boolean {
  if (option.combo.size === 5) return false
  const rank = option.combo.cards[0]!.rank
  return hand.filter((card) => card.rank === rank).length > option.combo.size
}

function chooseEasy(options: Option[], leading: boolean): Move {
  if (options.length === 0) return { type: 'pass' }
  if (leading) {
    const smallest = Math.min(...options.map((option) => option.combo.size))
    return options.filter((option) => option.combo.size === smallest).sort(byKey)[0]!.move
  }
  return [...options].sort(byKey)[0]!.move
}

function chooseNormal(state: GameState, seat: number, options: Option[], leading: boolean): Move {
  if (options.length === 0) return { type: 'pass' }
  const hand = state.seats[seat]!.hand
  const inDanger = state.seats.some(
    (other, index) => index !== seat && other.hand.length <= DANGER_CARD_COUNT,
  )

  if (leading) {
    const withoutTwos = options.filter((option) => !hasTwo(option))
    const pool = withoutTwos.length > 0 ? withoutTwos : options
    // Dump as many low cards as possible: biggest combo first, then the lowest one of that size.
    return [...pool].sort(
      (a, b) =>
        b.combo.size - a.combo.size || highestValue(a.combo.cards) - highestValue(b.combo.cards),
    )[0]!.move
  }

  const cheap = options.filter((option) => !hasTwo(option) && !breaksGroup(option, hand))
  const pool = inDanger ? options : cheap
  if (pool.length === 0) return { type: 'pass' }
  return [...pool].sort(byKey)[0]!.move
}

export function chooseMove(state: GameState, seat: number): Move {
  const options = playOptions(state, seat)
  const leading = state.lastPlay === null
  return state.seats[seat]!.level === 'normal'
    ? chooseNormal(state, seat, options, leading)
    : chooseEasy(options, leading)
}
