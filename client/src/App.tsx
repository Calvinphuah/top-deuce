import { cardId } from '@big-two/shared'
import { GameScreen } from './GameScreen'
import { canPlay } from './canPlay'
import { useGameSounds, useMuted } from './sounds'
import { useTally } from './tally'
import { Table } from './table/Table'
import { useHandOrder, type HandMode } from './table/useHandOrder'
import { useGame } from './useGame'
import { useTestHook } from './testHook'

/** What the Sort tile says the hand is ordered by right now. */
const SORT_LABELS: Record<HandMode, string> = {
  number: 'By rank',
  suit: 'By suit',
  mine: 'My order',
}

/** Two arrows, up and down: the usual sign for "change the order". */
function SortIcon() {
  return (
    <svg className="sort-icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6 16V4m0 0L2.5 7.5M6 4l3.5 3.5M14 4v12m0 0l-3.5-3.5M14 16l3.5-3.5" />
    </svg>
  )
}

/** Wires the live game into the screen. */
export function App() {
  const game = useGame()
  const hand = useHandOrder(game.view?.hand ?? [])
  const sound = useMuted()
  const tally = useTally(game.view)
  useGameSounds(game.view, sound.muted)
  useTestHook({
    view: () => game.view,
    handOrder: () => hand.order,
    select: game.select,
    newGame: (seed) => void game.newGame(seed),
  })

  const table = game.view && (
    <Table
      view={game.view}
      order={hand.order}
      selected={game.selected}
      onToggle={game.toggle}
      onMove={hand.move}
    />
  )

  const handTools = (
    <button
      className="tile tile-cream tile-large sort"
      data-cy="sort"
      data-mode={hand.mode}
      aria-label={`Sort: ${SORT_LABELS[hand.mode]}`}
      onClick={hand.cycleSort}
    >
      <SortIcon />
      <span className="tile-label">{SORT_LABELS[hand.mode]}</span>
    </button>
  )

  const selectedCards = (game.view?.hand ?? []).filter((card) =>
    game.selected.includes(cardId(card)),
  )

  return (
    <GameScreen
      view={game.view}
      error={game.error}
      canPlay={canPlay(selectedCards, game.view?.lastPlay ?? null, game.view?.firstMove)}
      muted={sound.muted}
      totals={tally.rounds > 0 ? tally.totals : null}
      botLevel={game.botLevel}
      table={table}
      handTools={handTools}
      onBotLevelChange={game.setBotLevel}
      onNewGame={() => void game.newGame()}
      onPlay={() => void game.play()}
      onPass={() => void game.pass()}
      onHint={game.hint}
      onToggleMute={sound.toggleMuted}
    />
  )
}
