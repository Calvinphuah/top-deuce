import { cardId } from '@big-two/shared'
import { GameScreen } from './GameScreen'
import { playHint } from './playHint'
import { TileButton } from './TileButton'
import { Table } from './table/Table'
import { useHandOrder, type HandMode } from './table/useHandOrder'
import { useGame } from './useGame'
import { useTestHook } from './testHook'

/** What the Sort tile says the hand is ordered by right now. */
const SORT_LABELS: Record<HandMode, string> = {
  number: 'by rank',
  suit: 'by suit',
  mine: 'my order',
}

/** Wires the live game into the screen. */
export function App() {
  const game = useGame()
  const hand = useHandOrder(game.view?.hand ?? [])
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
    <TileButton
      label="Sort"
      glyph="排"
      hint={SORT_LABELS[hand.mode]}
      tone="rosewood"
      data-cy="sort"
      data-mode={hand.mode}
      onClick={hand.cycleSort}
    />
  )

  const selectedCards = (game.view?.hand ?? []).filter((card) =>
    game.selected.includes(cardId(card)),
  )

  return (
    <GameScreen
      view={game.view}
      error={game.error}
      selectedCount={game.selected.length}
      playHint={playHint(selectedCards)}
      botLevel={game.botLevel}
      table={table}
      handTools={handTools}
      onBotLevelChange={game.setBotLevel}
      onNewGame={() => void game.newGame()}
      onPlay={() => void game.play()}
      onPass={() => void game.pass()}
    />
  )
}
