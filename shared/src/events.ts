import type { CardId } from './cards'
import type { BotLevel, PlayerView } from './game'

/** The server's reply to every request, sent as a Socket.IO acknowledgement. */
export type AckResult = { ok: true } | { ok: false; error: string }
type Ack = (result: AckResult) => void

export interface ClientToServerEvents {
  'game:new': (payload: { botLevel: BotLevel; seed?: number }, ack: Ack) => void
  'game:join': (payload: { gameId: string }, ack: Ack) => void
  'game:play': (payload: { cardIds: CardId[] }, ack: Ack) => void
  'game:pass': (ack: Ack) => void
}

export interface ServerToClientEvents {
  'game:state': (view: PlayerView) => void
}
