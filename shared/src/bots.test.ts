import { describe, expect, it } from 'vitest'
import { parseCard } from './cards'
import { chooseHardRules, chooseMove } from './bots'
import { applyMove, newGame, type BotLevel, type GameState } from './game'

const cards = (ids: string) => ids.split(' ').map(parseCard)

/** Seat 0 has just led a single; it's seat 1's turn. Opponents hold `otherCount` cards each. */
function followingSingle(lead: string, hand: string, otherCount = 8): GameState {
  return {
    ...leading(hand, otherCount),
    lastPlay: { seat: 0, combo: { kind: 'single', cards: cards(lead), size: 1, key: 0 } },
  }
}

/** Seat 1 starts a new round. Opponents hold `otherCount` low cards each. */
function leading(hand: string, otherCount = 8): GameState {
  const filler = (count: number) => Array.from({ length: count }, () => parseCard('3C'))
  return {
    id: 'test',
    seats: [0, 1, 2, 3].map((seat) => ({
      name: `Seat ${seat}`,
      isBot: seat !== 0,
      level: seat === 0 ? null : 'normal',
      hand: seat === 1 ? cards(hand) : filler(otherCount),
    })),
    turn: 1,
    lastPlay: null,
    passesInRow: 0,
    passed: [],
    firstMove: false,
    winner: null,
    log: [],
  }
}

/** Hard bots count cards, so opponents hold aces here: the bot's low cards can still be beaten. */
function asHard(state: GameState): GameState {
  return {
    ...state,
    seats: state.seats.map((seat, index) => ({
      ...seat,
      level: index === 0 ? null : 'hard',
      hand: index === 1 ? seat.hand : seat.hand.map(() => parseCard('14D')),
    })),
  }
}

function withKey(state: GameState, key: number): GameState {
  return { ...state, lastPlay: { ...state.lastPlay!, combo: { ...state.lastPlay!.combo, key } } }
}

const SINGLE_5D = 5 * 4
const SINGLE_10D = 10 * 4

/** Plays a whole game with a bot in every seat; `levels` gives each seat's level in order. */
function playBotOnlyGame(seed: number, levels: BotLevel[], choose = chooseMove): GameState {
  let state = newGame(`sim-${seed}`, seed, levels[0]!)
  state = {
    ...state,
    seats: state.seats.map((seat, index) => ({ ...seat, isBot: true, level: levels[index]! })),
  }
  for (let step = 0; step < 500 && state.winner === null; step++) {
    const result = applyMove(state, state.turn, choose(state, state.turn))
    if (!result.ok) throw new Error(`Bot made an illegal move: ${result.error}`)
    state = result.state
  }
  return state
}

describe('chooseMove', () => {
  it('lets normal bots finish 50 games with only legal moves', () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(playBotOnlyGame(seed, ['normal', 'normal', 'normal', 'normal']).winner).not.toBeNull()
    }
  })

  it(
    'lets hard bots finish 3 games with only legal moves, simulation included',
    {
      timeout: 30_000,
    },
    () => {
      for (let seed = 1; seed <= 3; seed++) {
        expect(playBotOnlyGame(seed, ['hard', 'hard', 'hard', 'hard']).winner).not.toBeNull()
      }
    },
  )

  it.each(['normal', 'hard'] as const)('opens with the 3 of diamonds as a %s bot', (level) => {
    const game = newGame('g', 3, level)
    const move = chooseMove(game, game.turn)
    expect(move.type === 'play' && move.cards.includes('3D')).toBe(true)
  })

  it('plays an old saved easy bot as a normal one', () => {
    const state = withKey(followingSingle('10D', '12C 12H 15S 4D'), SINGLE_10D)
    const saved = {
      ...state,
      seats: state.seats.map((seat) => ({ ...seat, level: 'easy' as unknown as BotLevel })),
    }
    expect(chooseMove(saved, 1)).toEqual({ type: 'pass' })
  })

  it('beats a low single with its lowest card, not its 2', () => {
    const state = withKey(followingSingle('5D', '6D 15S 9C 9H'), SINGLE_5D)
    expect(chooseMove(state, 1)).toEqual({ type: 'play', cards: ['6D'] })
  })

  it('passes rather than break a pair or spend a 2 while opponents have many cards', () => {
    const state = withKey(followingSingle('10D', '12C 12H 15S 4D'), SINGLE_10D)
    expect(chooseMove(state, 1)).toEqual({ type: 'pass' })
  })

  it('spends a 2 once an opponent is close to winning', () => {
    const state = withKey(followingSingle('10D', '12C 12H 15S 4D', 2), SINGLE_10D)
    const move = chooseMove(state, 1)
    expect(move.type).toBe('play')
  })

  describe('hard rules', () => {
    it('leads a card nobody can beat when only one play would be left', () => {
      expect(chooseHardRules(asHard(leading('15S 4D')), 1)).toEqual({
        type: 'play',
        cards: ['15S'],
      })
    })

    it('leads a planned straight whole', () => {
      const move = chooseHardRules(asHard(leading('3D 4C 5H 6S 7D 9C 9H 12S')), 1)
      expect(move).toEqual({ type: 'play', cards: ['3D', '4C', '5H', '6S', '7D'] })
    })

    it('avoids leading a pair when an opponent has two cards left', () => {
      const move = chooseHardRules(asHard(leading('4D 9C 9H 12S', 2)), 1)
      expect(move).toEqual({ type: 'play', cards: ['4D'] })
    })

    it('beats a single without breaking its straight', () => {
      const state = asHard(withKey(followingSingle('5D', '3D 4C 5H 6S 7D 13S'), SINGLE_5D))
      expect(chooseHardRules(state, 1)).toEqual({ type: 'play', cards: ['13S'] })
    })

    it('lets hard bots finish 50 games with only legal moves', () => {
      for (let seed = 1; seed <= 50; seed++) {
        const levels: BotLevel[] = ['hard', 'hard', 'hard', 'hard']
        expect(playBotOnlyGame(seed, levels, chooseHardRules).winner).not.toBeNull()
      }
    })

    it('wins more games than normal bots at the same table', () => {
      const games = 200
      let hardWins = 0
      const choose = (state: GameState, seat: number) =>
        state.seats[seat]!.level === 'hard' ? chooseHardRules(state, seat) : chooseMove(state, seat)
      for (let seed = 1; seed <= games; seed++) {
        const winner = playBotOnlyGame(seed, ['normal', 'hard', 'normal', 'hard'], choose).winner
        if (winner === 1 || winner === 3) hardWins++
      }
      expect(hardWins / games).toBeGreaterThan(0.7)
    })
  })
})
