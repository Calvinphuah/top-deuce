import { useEffect, useState } from 'react'
import {
  cardId,
  type AckResult,
  type BotLevel,
  type CardId,
  type PlayerView,
} from '@big-two/shared'
import { REPLY_TIMEOUT_MS, request, socket } from './socket'

const GAME_ID_KEY = 'bigTwo.gameId'

const withTimeout = () => socket.timeout(REPLY_TIMEOUT_MS)

/** Connects the UI to the server: the latest game view, the selected cards, and the moves. */
export function useGame() {
  const [view, setView] = useState<PlayerView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<CardId[]>([])
  const [botLevel, setBotLevel] = useState<BotLevel>('easy')

  useEffect(() => {
    function onState(next: PlayerView) {
      setView(next)
      sessionStorage.setItem(GAME_ID_KEY, next.gameId)
    }

    // After a page reload or a lost connection, pick the same game back up.
    async function onConnect() {
      const gameId = sessionStorage.getItem(GAME_ID_KEY)
      if (!gameId || socket.recovered) return
      const result = await request(() => withTimeout().emitWithAck('game:join', { gameId }))
      if (result.ok) return
      sessionStorage.removeItem(GAME_ID_KEY)
      setView(null)
      setError('That game has ended. Start a new game.')
    }

    socket.on('game:state', onState)
    socket.on('connect', onConnect)
    if (socket.connected) void onConnect()
    return () => {
      socket.off('game:state', onState)
      socket.off('connect', onConnect)
    }
  }, [])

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

  async function play() {
    const result = await request(() =>
      withTimeout().emitWithAck('game:play', { cardIds: selected }),
    )
    if (showResult(result)) setSelectedIds([])
  }

  async function pass() {
    showResult(await request(() => withTimeout().emitWithAck('game:pass')))
  }

  async function newGame(seed?: number) {
    setSelectedIds([])
    showResult(await request(() => withTimeout().emitWithAck('game:new', { botLevel, seed })))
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
    newGame,
  }
}
