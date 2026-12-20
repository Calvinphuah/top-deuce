import { randomInt, randomUUID } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import express from 'express'
import { Server, type Socket } from 'socket.io'
import {
  applyMove,
  chooseMove,
  newGame,
  viewFor,
  type AckResult,
  type BotLevel,
  type ClientToServerEvents,
  type GameState,
  type Move,
  type ServerToClientEvents,
} from '@big-two/shared'
import { GameStore } from './games'

const HUMAN_SEAT = 0
const BOT_LEVELS: BotLevel[] = ['normal', 'hard']
const OK: AckResult = { ok: true }
const RECOVERY_WINDOW_MS = 2 * 60 * 1000

export interface ServerOptions {
  /** Pause before each bot move, so players can follow the game. */
  botDelayMs: number
  /** Lets clients pick the deal. Only for tests: a known seed reveals every bot's hand. */
  allowSeed: boolean
  maxGames: number
  finishedGameTtlMs: number
  /** How long a game with nobody connected is kept, so a reload or short drop can rejoin it. */
  emptyGameTtlMs: number
  chooseBotMove: (state: GameState, seat: number) => Move
}

const DEFAULT_OPTIONS: Omit<ServerOptions, 'botDelayMs'> = {
  allowSeed: false,
  maxGames: 1000,
  finishedGameTtlMs: 10 * 60 * 1000,
  emptyGameTtlMs: RECOVERY_WINDOW_MS,
  chooseBotMove: chooseMove,
}

interface SocketData {
  gameId?: string
}

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>

const isCardIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= 13 && value.every((id) => typeof id === 'string')

/** Clients are untrusted: a missing ack callback must not crash the server. */
const safeAck = (ack: unknown) =>
  (typeof ack === 'function' ? ack : () => {}) as (result: AckResult) => void

export function createServer(partialOptions: Partial<ServerOptions> & { botDelayMs: number }) {
  const options: ServerOptions = { ...DEFAULT_OPTIONS, ...partialOptions }
  const app = express()
  app.get('/health', (_request, response) => {
    response.json({ ok: true })
  })
  const httpServer = createHttpServer(app)
  const io = new Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>(
    httpServer,
    {
      // Restores rooms and socket.data after a short drop; the client still rejoins if this fails.
      connectionStateRecovery: { maxDisconnectionDuration: RECOVERY_WINDOW_MS },
    },
  )
  const games = new GameStore()
  const botsRunning = new Set<string>()

  // Each game is a room. An empty room means nobody is playing it right now.
  io.of('/').adapter.on('delete-room', (room: string) => {
    if (games.get(room)) games.deleteAfter(room, options.emptyGameTtlMs)
  })
  io.of('/').adapter.on('join-room', (room: string) => {
    if (games.get(room)?.winner === null) games.cancelDelete(room)
  })

  /** Saves a new state, sends it, and schedules cleanup once the game is over. */
  function saveAndSend(state: GameState) {
    games.set(state)
    io.to(state.id).emit('game:state', viewFor(state, HUMAN_SEAT))
    if (state.winner !== null) games.deleteAfter(state.id, options.finishedGameTtlMs)
  }

  /** Plays bot turns one at a time until it's the human's turn or the game ends. */
  async function runBots(gameId: string) {
    if (botsRunning.has(gameId)) return
    botsRunning.add(gameId)
    try {
      for (;;) {
        await new Promise((resolve) => setTimeout(resolve, options.botDelayMs))
        // Read after the pause: the game may have changed or been deleted meanwhile.
        const state = games.get(gameId)
        if (!state || state.winner !== null || state.turn === HUMAN_SEAT) return
        const result = applyMove(state, state.turn, options.chooseBotMove(state, state.turn))
        if (!result.ok) throw new Error(`Bot made an illegal move: ${result.error}`)
        saveAndSend(result.state)
      }
    } catch (error) {
      // One broken game must not take the whole server down.
      console.error(`Ending game ${gameId}:`, error)
      games.delete(gameId)
    } finally {
      botsRunning.delete(gameId)
    }
  }

  function joinGame(socket: GameSocket, gameId: string) {
    if (socket.data.gameId) void socket.leave(socket.data.gameId)
    socket.data.gameId = gameId
    void socket.join(gameId)
    const state = games.get(gameId)
    if (state) socket.emit('game:state', viewFor(state, HUMAN_SEAT))
    void runBots(gameId)
  }

  function humanMove(socket: GameSocket, move: Move): AckResult {
    const gameId = socket.data.gameId
    const state = gameId ? games.get(gameId) : undefined
    if (!gameId || !state) return { ok: false, error: 'Game not found' }

    const result = applyMove(state, HUMAN_SEAT, move)
    if (!result.ok) return result
    saveAndSend(result.state)
    void runBots(gameId)
    return OK
  }

  io.on('connection', (socket: GameSocket) => {
    socket.on('game:new', (payload, ack) => {
      // One game per player: starting a new one throws the old one away.
      if (socket.data.gameId) games.delete(socket.data.gameId)
      if (games.size >= options.maxGames) {
        return safeAck(ack)({ ok: false, error: 'The server is full. Try again in a few minutes.' })
      }
      const botLevel = BOT_LEVELS.includes(payload?.botLevel) ? payload.botLevel : 'normal'
      const useSeed = options.allowSeed && Number.isInteger(payload?.seed)
      const state = newGame(randomUUID(), useSeed ? payload.seed! : randomInt(2 ** 31), botLevel)
      games.set(state)
      safeAck(ack)(OK)
      joinGame(socket, state.id)
    })

    socket.on('game:join', (payload, ack) => {
      const gameId = typeof payload?.gameId === 'string' ? payload.gameId : ''
      if (!games.get(gameId)) return safeAck(ack)({ ok: false, error: 'Game not found' })
      safeAck(ack)(OK)
      joinGame(socket, gameId)
    })

    socket.on('game:play', (payload, ack) => {
      if (!isCardIdList(payload?.cardIds)) return safeAck(ack)({ ok: false, error: 'Bad request' })
      safeAck(ack)(humanMove(socket, { type: 'play', cards: payload.cardIds }))
    })

    socket.on('game:pass', (ack) => safeAck(ack)(humanMove(socket, { type: 'pass' })))
  })

  return { httpServer, io, games }
}
