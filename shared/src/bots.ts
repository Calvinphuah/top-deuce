import { cardValue, parseCard, type Card } from './cards'
import { beats, classify, type Combo } from './combos'
import { legalMoves, subsets, type GameState, type Move } from './game'
import { createPlanner } from './handPlan'
import { bestBySimulation } from './simulate'

const TWO = 15
/** An opponent with this many cards or fewer could win soon, so the bot stops saving cards. */
const DANGER_CARD_COUNT = 3
/** Hard plays games out once someone is this close to winning; earlier it is too slow. */
const SIMULATE_CARD_COUNT = 6
/** Checking every 5-card combo the others could hold is too slow until few cards are left. */
const MAX_UNSEEN_FOR_FIVE = 15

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
    return [...pool].sort((a, b) => highestValue(a.combo.cards) - highestValue(b.combo.cards))[0]!
      .move
  }

  const cheap = options.filter((option) => !hasTwo(option) && !breaksGroup(option, hand))
  const pool = inDanger ? options : cheap
  if (pool.length === 0) return { type: 'pass' }
  return [...pool].sort(byKey)[0]!.move
}

/**
 * Builds a check for plays nobody else can beat. It only uses which cards are still out, which
 * any player can work out by counting the cards played so far, never who holds them.
 */
function unbeatableCheck(state: GameState, seat: number): (combo: Combo) => boolean {
  const stillOut = state.seats.flatMap((other, index) => (index === seat ? [] : other.hand))
  const cache = new Map<Combo, boolean>()
  return (combo) => {
    if (combo.size === 5 && stillOut.length > MAX_UNSEEN_FOR_FIVE) return false
    if (!cache.has(combo)) {
      const beaten = subsets(stillOut, combo.size).some((cards) => {
        const other = classify(cards)
        return other !== null && beats(other, combo)
      })
      cache.set(combo, !beaten)
    }
    return cache.get(combo)!
  }
}

/** Plans the whole hand, counts cards and looks for a sure win, like a careful player. */
function chooseHard(state: GameState, seat: number, options: Option[], leading: boolean): Move {
  if (options.length === 0) return { type: 'pass' }
  const hand = state.seats[seat]!.hand
  const planner = createPlanner(hand)
  const planLength = planner.plan([]).length
  const planAfter = (option: Option) => planner.plan(option.move.cards)
  const isUnbeatable = unbeatableCheck(state, seat)
  const otherCounts = state.seats.flatMap((other, index) =>
    index === seat ? [] : [other.hand.length],
  )
  const inDanger = otherCounts.some((count) => count <= DANGER_CARD_COUNT)

  // Sure win: this play holds the table and at most one play that can be beaten is left after it.
  const sureWin = options.find(
    (option) =>
      option.combo.size === hand.length ||
      (isUnbeatable(option.combo) &&
        planAfter(option).filter((combo) => !isUnbeatable(combo)).length <= 1),
  )
  if (sureWin) return sureWin.move

  if (leading) {
    const pieces = options.filter((option) => planAfter(option).length < planLength)
    return leadHard(pieces.length > 0 ? pieces : options, otherCounts, isUnbeatable)
  }
  // Following, a play may cost one extra play later: passing too often loses the table.
  const affordable = options.filter((option) => planAfter(option).length <= planLength)
  return followHard(affordable, options, inDanger, planAfter)
}

/** Leads the weakest planned play, saving strong ones and never handing a low player the win. */
function leadHard(
  pieces: Option[],
  otherCounts: number[],
  isUnbeatable: (combo: Combo) => boolean,
): Move {
  const weak = pieces.filter((option) => !isUnbeatable(option.combo) && !hasTwo(option))
  const pool = weak.length > 0 ? weak : pieces
  const safe = pool.filter((option) => !otherCounts.includes(option.combo.size))
  if (safe.length === 0) return [...pool].sort(byKey).at(-1)!.move
  return [...safe].sort((a, b) => highestValue(a.combo.cards) - highestValue(b.combo.cards))[0]!
    .move
}

/** Beats the table with the lowest affordable play; spends a 2 only when nearly out or in danger. */
function followHard(
  affordable: Option[],
  options: Option[],
  inDanger: boolean,
  planAfter: (option: Option) => Combo[],
): Move {
  if (inDanger) {
    const pool = affordable.length > 0 ? affordable : options
    return [...pool].sort(byKey)[0]!.move
  }
  const nearlyOut = (option: Option) => planAfter(option).length <= 2
  const cheap = affordable.filter((option) => !hasTwo(option) || nearlyOut(option))
  if (cheap.length === 0) return { type: 'pass' }
  return [...cheap].sort(byKey)[0]!.move
}

/** Hard's rules without simulation: fast enough to play every seat in a play-out. */
export function chooseHardRules(state: GameState, seat: number): Move {
  return chooseHard(state, seat, playOptions(state, seat), state.lastPlay === null)
}

/** Near the end, Hard checks its rules against play-outs of guessed deals. */
function chooseHardWithSimulation(state: GameState, seat: number): Move {
  const closeToEnd = state.seats.some((other) => other.hand.length <= SIMULATE_CARD_COUNT)
  return closeToEnd ? bestBySimulation(state, seat, chooseHardRules) : chooseHardRules(state, seat)
}

/** Saved games may still hold the old 'easy' level, so anything but 'hard' plays as normal. */
export function chooseMove(state: GameState, seat: number): Move {
  if (state.seats[seat]!.level === 'hard') return chooseHardWithSimulation(state, seat)
  return chooseNormal(state, seat, playOptions(state, seat), state.lastPlay === null)
}
