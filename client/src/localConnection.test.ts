import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cardId, newGame, type PlayerView } from '@big-two/shared'
import { localConnection, type SimpleStorage } from './localConnection'

const BOT_DELAY_MS = 100

function memoryStorage(): SimpleStorage {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

/** A seed whose deal gives the 3 of diamonds to `seat`, so a test knows who opens. */
function seedWhereSeatOpens(seat: number): number {
  for (let seed = 1; ; seed++) {
    if (newGame('probe', seed, 'normal').turn === seat) return seed
  }
}

function listen(connection: ReturnType<typeof localConnection>) {
  const views: PlayerView[] = []
  const onLost = vi.fn()
  const stop = connection.subscribe((view) => views.push(view), onLost)
  return { views, onLost, stop, latest: () => views.at(-1)! }
}

describe('localConnection', () => {
  let storage: SimpleStorage

  beforeEach(() => {
    vi.useFakeTimers()
    storage = memoryStorage()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('deals 13 cards to you when a game starts', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    expect(await connection.newGame('normal')).toEqual({ ok: true })
    expect(game.latest().hand).toHaveLength(13)
    expect(game.latest().seat).toBe(0)
  })

  it('deals on a plain http page, where the browser hides crypto.randomUUID', async () => {
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      throw new TypeError('crypto.randomUUID is not a function')
    })
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    expect(await connection.newGame('normal')).toEqual({ ok: true })
    expect(game.latest().hand).toHaveLength(13)
  })

  it('lets the bots play, one at a time, until it is your turn', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    await connection.newGame('normal', seedWhereSeatOpens(1))
    expect(game.latest().turn).toBe(1)

    vi.advanceTimersByTime(BOT_DELAY_MS - 1)
    expect(game.latest().lastPlay).toBeNull()

    vi.advanceTimersByTime(BOT_DELAY_MS * 3)
    expect(game.latest().turn).toBe(0)
    expect(game.latest().lastPlay).not.toBeNull()
  })

  it('refuses a move the rules do not allow, and keeps the game as it was', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    await connection.newGame('normal', seedWhereSeatOpens(0))
    const before = game.views.length
    const notThree = game.latest().hand.find((card) => cardId(card) !== '3D')!

    expect(await connection.play([cardId(notThree)])).toEqual({
      ok: false,
      error: 'First play must include 3♦',
    })
    expect(game.views).toHaveLength(before)
  })

  it('plays your cards and sends the new table', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    await connection.newGame('normal', seedWhereSeatOpens(0))

    expect(await connection.play(['3D'])).toEqual({ ok: true })
    expect(game.latest().hand).toHaveLength(12)
    expect(game.latest().lastPlay?.seat).toBe(0)
  })

  it('picks a saved game back up after the page reloads', async () => {
    const first = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const before = listen(first)
    await first.newGame('normal', seedWhereSeatOpens(0))
    await first.play(['3D'])
    before.stop()

    const reloaded = listen(localConnection({ storage, botDelayMs: BOT_DELAY_MS }))
    expect(reloaded.latest().gameId).toBe(before.latest().gameId)
    expect(reloaded.latest().hand).toHaveLength(12)
  })

  it('stops the bots when nobody is listening', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    const game = listen(connection)
    await connection.newGame('normal', seedWhereSeatOpens(1))
    game.stop()
    vi.advanceTimersByTime(BOT_DELAY_MS * 10)
    expect(game.latest().lastPlay).toBeNull()
  })

  it('starts fresh when the saved game cannot be read', () => {
    storage.setItem('topDeuce.game', '{not json')
    const game = listen(localConnection({ storage, botDelayMs: BOT_DELAY_MS }))
    expect(game.views).toHaveLength(0)
    expect(game.onLost).not.toHaveBeenCalled()
  })

  it('needs a game before you can move', async () => {
    const connection = localConnection({ storage, botDelayMs: BOT_DELAY_MS })
    expect(await connection.pass()).toEqual({ ok: false, error: 'Game not found' })
  })
})
