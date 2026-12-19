import { GameScreen } from './GameScreen'
import { Table } from './table/Table'
import { useHandOrder } from './table/useHandOrder'
import { useGame } from './useGame'
import { useTestHook } from './testHook'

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
    <>
      <button data-cy="sort-number" onClick={() => hand.sort('number')}>
        Sort by number
      </button>
      <button data-cy="sort-suit" onClick={() => hand.sort('suit')}>
        Sort by suit
      </button>
      {hand.canUndo && (
        <button data-cy="undo-sort" onClick={hand.undo}>
          Undo
        </button>
      )}
    </>
  )

  return (
    <GameScreen
      view={game.view}
      error={game.error}
      selectedCount={game.selected.length}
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
