import type { ReactNode } from 'react'
import { cardLabel, type BotLevel, type PlayerView } from '@big-two/shared'
import { TileButton } from './TileButton'

export interface GameScreenProps {
  view: PlayerView | null
  error: string | null
  selectedCount: number
  /** What the selected cards make, shown under Play. */
  playHint: string
  botLevel: BotLevel
  /** The PixiJS table. Passed in so this screen can be tested without a canvas. */
  table: ReactNode
  /** The sort button for the hand. */
  handTools: ReactNode
  onBotLevelChange: (level: BotLevel) => void
  onNewGame: () => void
  onPlay: () => void
  onPass: () => void
}

/** Everything around the table: menus, turn status, buttons and the result. Holds no state. */
export function GameScreen(props: GameScreenProps) {
  const { view, error, botLevel } = props

  return (
    <div className="game">
      <header className="topbar">
        <p className="brand">
          Big Two <span lang="zh-HK">鋤大D</span>
        </p>
        {view && <TurnStatus view={view} />}
        <div className="menu">
          <label className="level">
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
          <TileButton
            label="New game"
            tone="rosewood"
            size="small"
            data-cy="new-game"
            onClick={props.onNewGame}
          />
        </div>
      </header>

      {view ? <Game {...props} view={view} /> : <StartPanel onNewGame={props.onNewGame} />}

      {error && (
        <p className="toast" role="alert" data-cy="error">
          {error}
        </p>
      )}
    </div>
  )
}

const nameOf = (view: PlayerView, seat: number) =>
  seat === view.seat ? 'You' : (view.others.find((other) => other.seat === seat)?.name ?? '?')

function TurnStatus({ view }: { view: PlayerView }) {
  const yourTurn = view.turn === view.seat && view.winner === null
  return (
    <div className={`turn${yourTurn ? ' yours' : ''}`}>
      <p data-cy="turn-label">{yourTurn ? 'Your turn' : `${nameOf(view, view.turn)}'s turn`}</p>
      <p className="last-play" data-cy="last-play">
        {view.lastPlay
          ? `${nameOf(view, view.lastPlay.seat)} played ${view.lastPlay.combo.cards.map(cardLabel).join(' ')}`
          : 'Table is clear: lead anything'}
      </p>
    </div>
  )
}

function StartPanel({ onNewGame }: { onNewGame: () => void }) {
  return (
    <main className="start">
      <section className="panel start-panel">
        <h1>Big Two</h1>
        <p>You against Mei, Jun and Ling. Empty your hand first to win.</p>
        <TileButton label="Deal the cards" glyph="發" size="large" onClick={onNewGame} />
      </section>
    </main>
  )
}

function Game(props: GameScreenProps & { view: PlayerView }) {
  const { view, selectedCount } = props
  const yourTurn = view.turn === view.seat && view.winner === null

  return (
    <>
      <main className="table">{props.table}</main>

      <section className="controls" aria-label="Your move">
        <div className="hand-tools">{props.handTools}</div>
        <div className="actions">
          <TileButton
            label="Pass"
            glyph="過"
            tone="jade"
            data-cy="pass"
            disabled={!yourTurn}
            onClick={props.onPass}
          />
          <TileButton
            label="Play"
            glyph="出"
            hint={props.playHint}
            size="large"
            className={yourTurn && selectedCount > 0 ? 'tile-ready' : ''}
            data-cy="play"
            disabled={!yourTurn || selectedCount === 0}
            onClick={props.onPlay}
          />
        </div>
      </section>

      {view.winner !== null && view.scores && (
        <section className="result panel" aria-label="Result" data-cy="result">
          <h2>{view.winner === view.seat ? 'You win!' : `${nameOf(view, view.winner)} wins!`}</h2>
          <ul>
            {view.scores.map((score, seat) => (
              <li key={seat} className={seat === view.winner ? 'winner' : undefined}>
                <span>{nameOf(view, seat)}</span>
                <span>{score}</span>
              </li>
            ))}
          </ul>
          <TileButton label="Play again" glyph="再" onClick={props.onNewGame} />
        </section>
      )}
    </>
  )
}
