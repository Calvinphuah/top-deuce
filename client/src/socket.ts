import { io, type Socket } from 'socket.io-client'
import type { AckResult, ClientToServerEvents, ServerToClientEvents } from '@big-two/shared'
import type { GameConnection } from './connection'

const GAME_ID_KEY = 'bigTwo.gameId'
export const REPLY_TIMEOUT_MS = 5000

/** Turns a missing reply into an error result, so callers handle one shape. */
export async function request(send: () => Promise<AckResult>): Promise<AckResult> {
  try {
    return await send()
  } catch {
    return { ok: false, error: 'The server did not answer. Check your connection.' }
  }
}

/**
 * Plays against the game server. One shared connection for the whole app (Socket.IO's React
 * guide), made on first use. No URL: same origin, proxied by Vite in dev.
 */
export function socketConnection(): GameConnection {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io()
  const withTimeout = () => socket.timeout(REPLY_TIMEOUT_MS)

  return {
    subscribe(onState, onLost) {
      function handleState(view: Parameters<typeof onState>[0]) {
        sessionStorage.setItem(GAME_ID_KEY, view.gameId)
        onState(view)
      }

      // After a page reload or a lost connection, pick the same game back up.
      async function onConnect() {
        const gameId = sessionStorage.getItem(GAME_ID_KEY)
        if (!gameId || socket.recovered) return
        const result = await request(() => withTimeout().emitWithAck('game:join', { gameId }))
        if (result.ok) return
        sessionStorage.removeItem(GAME_ID_KEY)
        onLost()
      }

      socket.on('game:state', handleState)
      socket.on('connect', onConnect)
      if (socket.connected) void onConnect()
      return () => {
        socket.off('game:state', handleState)
        socket.off('connect', onConnect)
      }
    },
    newGame: (botLevel, seed) =>
      request(() => withTimeout().emitWithAck('game:new', { botLevel, seed })),
    play: (cardIds) => request(() => withTimeout().emitWithAck('game:play', { cardIds })),
    pass: () => request(() => withTimeout().emitWithAck('game:pass')),
  }
}
