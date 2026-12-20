import { describe, expect, it } from 'vitest'
import { cardId, parseCard } from './cards'
import {
  applyMove,
  legalMoves,
  newGame,
  scores,
  suggestPlay,
  viewFor,
  type GameState,
  type Move,
} from './game'

const cards = (ids: string) => (ids ? ids.split(' ').map(parseCard) : [])

/** A game mid-way through, with chosen hands and whose turn it is. */
function stateWith(hands: string[], overrides: Partial<GameState> = {}): GameState {
  return {
    id: 'test',
    seats: hands.map((hand, seat) => ({
      name: seat === 0 ? 'You' : `Bot ${seat}`,
      isBot: seat !== 0,
      level: seat === 0 ? null : 'normal',
      hand: cards(hand),
    })),
    turn: 0,
    lastPlay: null,
    passesInRow: 0,
    passed: [],
    firstMove: false,
    winner: null,
    log: [],
    ...overrides,
  }
}

const play = (ids: string): Move => ({ type: 'play', cards: ids.split(' ') })
const pass: Move = { type: 'pass' }

function mustApply(state: GameState, seat: number, move: Move): GameState {
  const result = applyMove(state, seat, move)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

describe('newGame', () => {
  const game = newGame('g1', 7, 'normal')

  it('deals 13 different cards to each of 4 seats', () => {
    const all = game.seats.flatMap((seat) => seat.hand.map(cardId))
    expect(game.seats.map((seat) => seat.hand.length)).toEqual([13, 13, 13, 13])
    expect(new Set(all).size).toBe(52)
  })

  it('starts with whoever holds the 3 of diamonds', () => {
    expect(game.seats[game.turn]!.hand.map(cardId)).toContain('3D')
    expect(game.firstMove).toBe(true)
  })

  it('makes seat 0 the human and the rest bots', () => {
    expect(game.seats.map((seat) => seat.isBot)).toEqual([false, true, true, true])
  })
})

describe('applyMove', () => {
  it('requires the first play to include the 3 of diamonds', () => {
    const state = stateWith(['3D 4C', '5D', '6D', '7D'], { firstMove: true })
    expect(applyMove(state, 0, play('4C'))).toEqual({
      ok: false,
      error: 'First play must include 3♦',
    })
  })

  it('rejects a move out of turn', () => {
    const state = stateWith(['3D', '5D', '6D', '7D'])
    expect(applyMove(state, 1, play('5D'))).toEqual({ ok: false, error: 'Not your turn' })
  })

  it('rejects cards the player does not hold and leaves the state alone', () => {
    const state = stateWith(['3D', '5D', '6D', '7D'])
    const before = structuredClone(state)
    expect(applyMove(state, 0, play('5D'))).toEqual({
      ok: false,
      error: "You don't have those cards",
    })
    expect(applyMove(state, 0, play('3D 3D'))).toEqual({
      ok: false,
      error: "You don't have those cards",
    })
    expect(state).toEqual(before)
  })

  it('rejects cards that make no combo', () => {
    const state = stateWith(['3D 4C 9H', '5D', '6D', '7D'])
    expect(applyMove(state, 0, play('3D 4C'))).toEqual({ ok: false, error: 'Not a valid combo' })
  })

  it('rejects a pass when leading', () => {
    const state = stateWith(['3D 4C', '5D', '6D', '7D'])
    expect(applyMove(state, 0, pass)).toEqual({ ok: false, error: 'You must play when leading' })
  })

  it('requires the same number of cards as the last play', () => {
    const afterSingle = mustApply(stateWith(['3D 4C', '5D 5C', '6D', '7D']), 0, play('3D'))
    expect(applyMove(afterSingle, 1, play('5D 5C'))).toEqual({
      ok: false,
      error: 'Must play the same number of cards',
    })
  })

  it('requires beating the last play', () => {
    const state = mustApply(stateWith(['9D 4C', '5D 8C', '6D', '7D']), 0, play('9D'))
    expect(applyMove(state, 1, play('5D'))).toEqual({
      ok: false,
      error: "Doesn't beat the last play",
    })
  })

  it('removes played cards and moves the turn on', () => {
    const state = mustApply(stateWith(['3D 4C', '5D', '6D', '7D']), 0, play('3D'))
    expect(state.seats[0]!.hand.map(cardId)).toEqual(['4C'])
    expect(state.turn).toBe(1)
    expect(state.lastPlay?.seat).toBe(0)
  })

  it('gives the lead back after three passes, so any size can be played', () => {
    let state = mustApply(stateWith(['3D 4C 4D', '5D', '6D', '7D']), 0, play('3D'))
    state = mustApply(state, 1, pass)
    state = mustApply(state, 2, pass)
    state = mustApply(state, 3, pass)
    expect(state.turn).toBe(0)
    expect(state.lastPlay).toBeNull()
    expect(applyMove(state, 0, play('4C 4D')).ok).toBe(true)
  })

  it('ends the game when a player plays their last card', () => {
    const state = mustApply(stateWith(['3D', '5D', '6D', '7D']), 0, play('3D'))
    expect(state.winner).toBe(0)
    expect(applyMove(state, 1, play('5D'))).toEqual({ ok: false, error: 'Game is over' })
  })

  it('writes what happened to the log', () => {
    const state = mustApply(stateWith(['3D 4C', '5D', '6D', '7D']), 0, play('3D'))
    expect(mustApply(state, 1, pass).log).toEqual(['You played 3♦', 'Bot 1 passed'])
  })
})

describe('legalMoves', () => {
  it('never offers a pass when leading', () => {
    expect(legalMoves(stateWith(['3D 3C 9H', '5D', '6D', '7D']), 0)).not.toContainEqual(pass)
  })

  it('offers singles, pairs and 5-card hands when leading', () => {
    const moves = legalMoves(stateWith(['3D 3C 4H 5S 6D 7C', '5D', '6D', '7D']), 0)
    expect(moves).toContainEqual(play('3D'))
    expect(moves).toContainEqual(play('3D 3C'))
    expect(moves).toContainEqual(play('3D 4H 5S 6D 7C'))
  })

  it('only offers moves that applyMove accepts', () => {
    const game = newGame('g2', 11, 'normal')
    for (const move of legalMoves(game, game.turn)) {
      expect(applyMove(game, game.turn, move).ok).toBe(true)
    }
  })

  it('offers only a pass when nothing beats the last play', () => {
    const state = mustApply(stateWith(['15S 4C', '5D 8C', '6D', '7D']), 0, play('15S'))
    expect(legalMoves(state, 1)).toEqual([pass])
  })
})

describe('viewFor', () => {
  it('shows only card counts for other seats', () => {
    const view = viewFor(stateWith(['3D 4C', '5D', '6D 7C', '7D']), 0)
    expect(view.hand.map(cardId)).toEqual(['3D', '4C'])
    expect(view.others).toEqual([
      { seat: 1, name: 'Bot 1', cardCount: 1 },
      { seat: 2, name: 'Bot 2', cardCount: 2 },
      { seat: 3, name: 'Bot 3', cardCount: 1 },
    ])
    expect(JSON.stringify(view.others)).not.toContain('hand')
  })

  it('includes scores only once someone has won', () => {
    expect(viewFor(stateWith(['3D', '5D', '6D', '7D']), 0).scores).toBeNull()
    const won = mustApply(stateWith(['3D', '5D', '6D', '7D']), 0, play('3D'))
    expect(viewFor(won, 0).scores).toEqual([3, -1, -1, -1])
  })
})

describe('viewFor: what the table needs to draw', () => {
  it('says when the opening play is still to come', () => {
    expect(viewFor(stateWith(['3D', '5D', '6D', '7D'], { firstMove: true }), 0).firstMove).toBe(
      true,
    )
    expect(viewFor(stateWith(['3D', '5D', '6D', '7D']), 0).firstMove).toBe(false)
  })

  it('lists the seats that passed on the play now on the table', () => {
    let state = mustApply(stateWith(['3D 9C', '5D', '6D', '7D 8D']), 0, play('9C'))
    expect(viewFor(state, 0).passed).toEqual([])
    state = mustApply(state, 1, pass)
    state = mustApply(state, 2, pass)
    expect(viewFor(state, 0).passed).toEqual([1, 2])
  })

  it('keeps showing who passed after the table clears, until the next play', () => {
    let state = mustApply(stateWith(['3D 9C', '5D', '6D', '7D 8D']), 0, play('9C'))
    for (const seat of [1, 2, 3]) state = mustApply(state, seat, pass)
    expect(viewFor(state, 0).passed).toEqual([1, 2, 3])
    state = mustApply(state, 0, play('3D'))
    expect(viewFor(state, 0).passed).toEqual([])
  })
})

describe('suggestPlay', () => {
  const lastPlay = (ids: string) => {
    const state = mustApply(stateWith([`${ids} 3D`, '5D', '6D', '7D']), 0, play(ids))
    return state.lastPlay
  }

  it('picks the lowest card that beats a single', () => {
    expect(suggestPlay(cards('4C 9D 12S'), lastPlay('8H'), false)).toEqual(['9D'])
  })

  it('answers a pair with the lowest pair that beats it', () => {
    expect(suggestPlay(cards('4C 4D 9D 9S 12S'), lastPlay('6C 6H'), false)).toEqual(['9D', '9S'])
  })

  it('has nothing to suggest when no cards beat the table', () => {
    expect(suggestPlay(cards('4C 5D'), lastPlay('15S'), false)).toBeNull()
  })

  it('leads with the lowest single on a clear table', () => {
    expect(suggestPlay(cards('7C 4D 9S'), null, false)).toEqual(['4D'])
  })

  it('opens the game with the 3 of diamonds', () => {
    expect(suggestPlay(cards('3C 3D 9S'), null, true)).toEqual(['3D'])
  })
})

describe('scores', () => {
  it('charges 1 per card, double at 10 or more, triple at 13, and pays it all to the winner', () => {
    const ten = '3D 4D 5D 6D 7D 8D 9D 10D 11D 12D'
    const thirteen = '3S 4S 5S 6S 7S 8S 9S 10S 11S 12S 13S 14S 15S'
    const state = stateWith(['', '3C 4C 5C', ten, thirteen], { winner: 0 })
    expect(scores(state)).toEqual([62, -3, -20, -39])
  })
})
