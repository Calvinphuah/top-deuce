import type { GameState } from '@big-two/shared'

/** Games live in memory for v1; a restart ends every game. Each game can have one pending delete timer. */
export class GameStore {
  private games = new Map<string, GameState>()
  private deleteTimers = new Map<string, NodeJS.Timeout>()

  get size(): number {
    return this.games.size
  }

  get(id: string): GameState | undefined {
    return this.games.get(id)
  }

  set(state: GameState): void {
    this.games.set(state.id, state)
  }

  delete(id: string): void {
    this.cancelDelete(id)
    this.games.delete(id)
  }

  deleteAfter(id: string, ms: number): void {
    this.cancelDelete(id)
    const timer = setTimeout(() => this.delete(id), ms)
    timer.unref()
    this.deleteTimers.set(id, timer)
  }

  cancelDelete(id: string): void {
    clearTimeout(this.deleteTimers.get(id))
    this.deleteTimers.delete(id)
  }
}
