import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { io as connect, type Socket } from 'socket.io-client'
import {
  parseCard,
  type ClientToServerEvents,
  type GameState,
  type PlayerView,
  type ServerToClientEvents,
} from '@big-two/shared'
import { createServer, type ServerOptions } from './socket'

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

let server: ReturnType<typeof createServer>
let client: ClientSocket
let states: PlayerView[]
let extraClients: ClientSocket[] = []

async function connectClient(): Promise<ClientSocket> {
  const { port } = server.httpServer.address() as AddressInfo
  const socket: ClientSocket = connect(`http://localhost:${port}`, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', () => resolve(null)))
  return socket
}

/** Starts a fresh server with the given options and connects the main test client to it. */
async function start(options: Partial<ServerOptions> = {}) {
  stop()
  server = createServer({ botDelayMs: 0, ...options })
  await new Promise<void>((resolve) => server.httpServer.listen(0, resolve))
  client = await connectClient()
  states = []
  client.on('game:state', (view) => {
    states.push(view)
  })
}

function stop() {
  client?.disconnect()
  extraClients.forEach((socket) => socket.disconnect())
  extraClients = []
  server?.io.close()
}

beforeEach(() => start())
afterEach(stop)

const waitFor = async (check: () => boolean) => {
  for (let tries = 0; tries < 200 && !check(); tries++) await new Promise((r) => setTimeout(r, 5))
  if (!check()) throw new Error('Timed out waiting')
}

const last = () => states[states.length - 1]!

/** Joins a game and waits for its first state, so later counts start from a known point. */
async function join(gameId: string) {
  const before = states.length
  const result = await client.emitWithAck('game:join', { gameId })
  await waitFor(() => states.length > before)
  return result
}

function riggedGame(hands: string[]): GameState {
  return {
    id: 'rigged',
    seats: hands.map((hand, seat) => ({
      name: seat === 0 ? 'You' : `Bot ${seat}`,
      isBot: seat !== 0,
      level: seat === 0 ? null : 'normal',
      hand: hand.split(' ').map(parseCard),
    })),
    turn: 0,
    lastPlay: null,
    passesInRow: 0,
    passed: [],
    firstMove: false,
    winner: null,
    log: [],
  }
}

describe('game socket', () => {
  it('deals a new game and sends the human a 13-card hand', async () => {
    expect(await client.emitWithAck('game:new', { botLevel: 'normal', seed: 7 })).toEqual({
      ok: true,
    })
    await waitFor(() => states.length > 0)
    expect(states[0]!.hand).toHaveLength(13)
  })

  it('answers an illegal play with the engine error and keeps the hand', async () => {
    server.games.set(riggedGame(['3D 4D', '5D', '6D', '7D']))
    await join('rigged')

    const result = await client.emitWithAck('game:play', { cardIds: ['15S'] })
    expect(result).toEqual({ ok: false, error: "You don't have those cards" })
    expect(last().hand).toHaveLength(2)
  })

  it('rejects a payload that is not a list of card ids', async () => {
    server.games.set(riggedGame(['3D 4D', '5D', '6D', '7D']))
    await join('rigged')
    const badPayload = { cardIds: 'all' } as unknown as { cardIds: string[] }
    expect(await client.emitWithAck('game:play', badPayload)).toEqual({
      ok: false,
      error: 'Bad request',
    })
  })

  it('runs the bots until it is the human turn again', async () => {
    server.games.set(riggedGame(['3D 4D', '5D 9D', '6D 10D', '7D 11D']))
    await join('rigged')
    const before = states.length

    await client.emitWithAck('game:play', { cardIds: ['3D'] })
    // One state for the human's play, then one per bot move.
    await waitFor(() => states.length === before + 4)
    expect(last().turn).toBe(0)
    expect(last().log).toEqual([
      'You played 3♦',
      'Bot 1 played 5♦',
      'Bot 2 played 6♦',
      'Bot 3 played 7♦',
    ])
  })

  it('rejoins a game by id and sends its current state', async () => {
    await client.emitWithAck('game:new', { botLevel: 'normal', seed: 7 })
    await waitFor(() => states.length > 0)
    const gameId = states[0]!.gameId
    expect(await join(gameId)).toEqual({ ok: true })
    expect(last().gameId).toBe(gameId)
  })

  it('reports an unknown game id', async () => {
    expect(await client.emitWithAck('game:join', { gameId: 'nope' })).toEqual({
      ok: false,
      error: 'Game not found',
    })
  })

  it('stops the bots once the human wins', async () => {
    server.games.set(riggedGame(['3D', '5D 6D', '7D 8D', '9D 10D']))
    await join('rigged')

    await client.emitWithAck('game:play', { cardIds: ['3D'] })
    await waitFor(() => last().winner === 0)
    await new Promise((r) => setTimeout(r, 50))
    expect(states).toHaveLength(2)
    expect(last().scores).toEqual([0, -2, -2, -2])
  })

  it('uses a chosen seed only when seeds are allowed', async () => {
    // The first state of a game we haven't seen yet is its fresh deal.
    const handFor = async () => {
      const seen = new Set(states.map((view) => view.gameId))
      await client.emitWithAck('game:new', { botLevel: 'normal', seed: 7 })
      await waitFor(() => states.some((view) => !seen.has(view.gameId)))
      return states.find((view) => !seen.has(view.gameId))!.hand
    }
    expect(await handFor()).not.toEqual(await handFor())

    await start({ allowSeed: true })
    expect(await handFor()).toEqual(await handFor())
  })

  it('keeps serving after a bot makes an illegal move, and ends that game', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    await start({ chooseBotMove: () => ({ type: 'play', cards: ['99X'] }) })
    server.games.set(riggedGame(['3D 4D', '5D', '6D', '7D']))
    await join('rigged')

    await client.emitWithAck('game:play', { cardIds: ['3D'] })
    await waitFor(() => logError.mock.calls.length > 0)
    expect(await client.emitWithAck('game:pass')).toEqual({ ok: false, error: 'Game not found' })
    expect(await client.emitWithAck('game:new', { botLevel: 'normal' })).toEqual({ ok: true })
    logError.mockRestore()
  })

  it('deletes your previous game when you start a new one', async () => {
    await client.emitWithAck('game:new', { botLevel: 'normal' })
    await waitFor(() => states.length > 0)
    const firstGameId = states[0]!.gameId

    await client.emitWithAck('game:new', { botLevel: 'normal' })
    expect(server.games.get(firstGameId)).toBeUndefined()
  })

  it('refuses new games when the server is full', async () => {
    await start({ maxGames: 1 })
    await client.emitWithAck('game:new', { botLevel: 'normal' })
    const other = await connectClient()
    extraClients.push(other)
    expect(await other.emitWithAck('game:new', { botLevel: 'normal' })).toEqual({
      ok: false,
      error: 'The server is full. Try again in a few minutes.',
    })
  })

  it('deletes a finished game after a while', async () => {
    await start({ finishedGameTtlMs: 10 })
    server.games.set(riggedGame(['3D', '5D 6D', '7D 8D', '9D 10D']))
    await join('rigged')
    await client.emitWithAck('game:play', { cardIds: ['3D'] })
    await waitFor(() => server.games.get('rigged') === undefined)
  })

  it('deletes a game once nobody has been in it for a while', async () => {
    await start({ emptyGameTtlMs: 10 })
    await client.emitWithAck('game:new', { botLevel: 'normal' })
    await waitFor(() => states.length > 0)
    const gameId = states[0]!.gameId

    client.disconnect()
    await waitFor(() => server.games.get(gameId) === undefined)
  })
})
