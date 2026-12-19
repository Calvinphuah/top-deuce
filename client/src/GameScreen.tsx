import type { ReactNode } from 'react'
import { cardLabel, type BotLevel, type PlayerView } from '@big-two/shared'

export interface GameScreenProps {
  view: PlayerView | null
  error: string | null
  selectedCount: number
  botLevel: BotLevel
  /** The PixiJS table. Passed in so this screen can be tested without a canvas. */
  table: ReactNode
  /** Sort and undo buttons for the hand. */
  handTools: ReactNode
  onBotLevelChange: (level: BotLevel) => void
  onNewGame: () => void
  onPlay: () => void
  onPass: () => void
}

/** Everything around the table: menus, turn status, buttons and the result. Holds no state. */
export function GameScreen(props: GameScreenProps) {
  const { view, error, selectedCount, botLevel } = props

  return (
    <main className="screen">
      <header className="topbar">
        <h1>Big Two</h1>
        <label>
          Bots
          <select
            data-cy="bot-level"
            value={botLevel}
            onChange={(event) => props.onBotLevelChange(event.target.value as BotLevel)}
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
          </select>
        </label>
        <button data-cy="new-game" onClick={props.onNewGame}>
          New game
        </button>
      </header>

      {view ? (
        <Game {...props} view={view} selectedCount={selectedCount} />
      ) : (
        <p>Start a new game to play.</p>
      )}

      {error && (
        <p className="error" role="alert" data-cy="error">
          {error}
        </p>
      )}
    </main>
  )
}

function Game(props: GameScreenProps & { view: PlayerView }) {
  const { view, selectedCount } = props
  const nameOf = (seat: number) =>
    seat === view.seat ? 'You' : (view.others.find((other) => other.seat === seat)?.name ?? '?')
  const yourTurn = view.turn === view.seat && view.winner === null

  return (
    <>
      <section className="status">
        <p data-cy="turn-label">{yourTurn ? 'Your turn' : `${nameOf(view.turn)}'s turn`}</p>
        <p data-cy="last-play">
          {view.lastPlay
            ? `${nameOf(view.lastPlay.seat)} played ${view.lastPlay.combo.cards.map(cardLabel).join(' ')}`
            : 'Table is clear: lead anything'}
        </p>
      </section>

      <div className="table">{props.table}</div>

      <section className="controls">
        {props.handTools}
        <button data-cy="play" disabled={!yourTurn || selectedCount === 0} onClick={props.onPlay}>
          Play
        </button>
        <button data-cy="pass" disabled={!yourTurn} onClick={props.onPass}>
          Pass
        </button>
      </section>

      {view.winner !== null && view.scores && (
        <section className="result" aria-label="Result" data-cy="result">
          <h2>{view.winner === view.seat ? 'You win!' : `${nameOf(view.winner)} wins!`}</h2>
          <ul>
            {view.scores.map((score, seat) => (
              <li key={seat}>
                <span>{nameOf(seat)}</span>
                <span>{score}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
