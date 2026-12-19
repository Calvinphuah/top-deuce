import { io, type Socket } from 'socket.io-client'
import type { AckResult, ClientToServerEvents, ServerToClientEvents } from '@big-two/shared'

/** One shared connection for the whole app (Socket.IO's React guide). No URL: same origin, proxied by Vite in dev. */
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io()

export const REPLY_TIMEOUT_MS = 5000

/** Turns a missing reply into an error result, so callers handle one shape. */
export async function request(send: () => Promise<AckResult>): Promise<AckResult> {
  try {
    return await send()
  } catch {
    return { ok: false, error: 'The server did not answer. Check your connection.' }
  }
}
