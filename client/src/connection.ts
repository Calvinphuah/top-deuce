import type { AckResult, BotLevel, CardId, PlayerView } from '@big-two/shared'

/** How the screen talks to a game: a server over Socket.IO, or a game run inside this browser. */
export interface GameConnection {
  /**
   * Starts listening. `onState` gets every new view of the game; `onLost` is called when a
   * saved game can't be picked back up. Returns a function that stops listening.
   */
  subscribe: (onState: (view: PlayerView) => void, onLost: () => void) => () => void
  newGame: (botLevel: BotLevel, seed?: number) => Promise<AckResult>
  play: (cardIds: CardId[]) => Promise<AckResult>
  pass: () => Promise<AckResult>
}
