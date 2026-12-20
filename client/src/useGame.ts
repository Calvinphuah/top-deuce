import { useEffect, useState } from 'react'
import {
  cardId,
  suggestPlay,
  type AckResult,
  type BotLevel,
  type CardId,
  type PlayerView,
} from '@big-two/shared'
import type { GameConnection } from './connection'
import { localConnection } from './localConnection'
import { socketConnection } from './socket'

/** How long an error stays on screen before it clears itself. */
const ERROR_MS = 3500

/**
 * Where the game runs, chosen when the app is built: on the server by default, or inside the
 * browser for a static host such as Cloudflare Pages (VITE_OFFLINE=1).
 */
const connection: GameConnection =
  import.meta.env.VITE_OFFLINE === '1' ? localConnection() : socketConnection()

/** Connects the UI to the game: the latest view, the selected cards, and the moves. */
export function useGame() {
  const [view, setView] = useState<PlayerView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<CardId[]>([])
  const [botLevel, setBotLevel] = useState<BotLevel>('normal')

  useEffect(
    () =>
      connection.subscribe(setView, () => {
        setView(null)
        setError('That game has ended. Start a new game.')
      }),
    [],
  )

  // An error is a passing note, not a state: it clears itself after a moment.
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(null), ERROR_MS)
    return () => clearTimeout(timer)
  }, [error])

  // Played cards leave the hand, so keep only selections that are still in it.
  const handIds = view?.hand.map(cardId) ?? []
  const selected = selectedIds.filter((id) => handIds.includes(id))

  function showResult(result: AckResult) {
    setError(result.ok ? null : result.error)
    return result.ok
  }

  function toggle(id: CardId) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
    )
  }

  /** Picks the lowest play that is allowed right now, so a stuck player can see one. */
  function hint() {
    if (!view) return
    const cards = suggestPlay(view.hand, view.lastPlay, view.firstMove)
    if (cards) setSelectedIds(cards)
    setError(cards ? null : 'Nothing in your hand beats that. Pass.')
  }

  async function play() {
    if (showResult(await connection.play(selected))) setSelectedIds([])
  }

  async function pass() {
    showResult(await connection.pass())
  }

  async function newGame(seed?: number) {
    setSelectedIds([])
    showResult(await connection.newGame(botLevel, seed))
  }

  return {
    view,
    error,
    selected,
    botLevel,
    setBotLevel,
    toggle,
    select: setSelectedIds,
    play,
    pass,
    hint,
    newGame,
  }
}
