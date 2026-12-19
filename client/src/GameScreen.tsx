import type { ReactNode } from 'react'
import { cardLabel, type BotLevel, type PlayerView } from '@big-two/shared'
import { TileButton } from './TileButton'

export interface GameScreenProps {
  view: PlayerView | null
  error: string | null
  /** Whether the picked cards can be played right now. */
  canPlay: boolean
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

const BOT_LEVELS: { value: BotLevel; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'normal', label: 'Normal' },
]

/** The name as a drawn mark: a red 2 on a card, the highest card in the game. */
function Logo() {
  return (
    <span className="logo">
      <span className="logo-mark" aria-hidden="true">
        <span className="logo-back" />
        <span className="logo-front">2</span>
      </span>
      <span className="logo-word">
        <span className="logo-top">Top</span> <span className="logo-deuce">Deuce</span>
      </span>
    </span>
  )
}

/** Everything around the table: menus, turn status, buttons and the result. Holds no state. */
export function GameScreen(props: GameScreenProps) {
  const { view, error, botLevel } = props

  return (
    <div className="game">
      <header className="topbar">
        <p className="brand">
          <Logo />
        </p>
        {view && <TurnStatus view={view} />}
        <div className="menu">
          <fieldset className="level" data-cy="bot-level">
            <legend>Bots</legend>
            {BOT_LEVELS.map((level) => (
              <label key={level.value}>
                <input
                  type="radio"
                  name="bot-level"
                  value={level.value}
                  checked={botLevel === level.value}
                  onChange={() => props.onBotLevelChange(level.value)}
                />
                <span>{level.label}</span>
              </label>
            ))}
          </fieldset>
          <TileButton label="New game" size="small" data-cy="new-game" onClick={props.onNewGame} />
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
      <span className="turn-dot" aria-hidden="true">
        {nameOf(view, view.turn)[0]}
      </span>
      <div>
        <p data-cy="turn-label">{yourTurn ? 'Your turn' : `${nameOf(view, view.turn)}'s turn`}</p>
        <p className="last-play" data-cy="last-play">
          {view.lastPlay
            ? `${nameOf(view, view.lastPlay.seat)} played ${view.lastPlay.combo.cards.map(cardLabel).join(' ')}`
            : 'Table is clear: lead anything'}
        </p>
      </div>
    </div>
  )
}

function StartPanel({ onNewGame }: { onNewGame: () => void }) {
  return (
    <main className="start">
      <section className="panel start-panel">
        <h1>
          <Logo />
        </h1>
        <p>You against Mei, Jun and Ling. Empty your hand first to win.</p>
        <TileButton label="Deal the cards" tone="red" onClick={onNewGame} />
      </section>
    </main>
  )
}

function Game(props: GameScreenProps & { view: PlayerView }) {
  const { view } = props
  const yourTurn = view.turn === view.seat && view.winner === null

  return (
    <>
      <main className="table">{props.table}</main>

      <section className="controls" aria-label="Your move">
        <div className="hand-tools">{props.handTools}</div>
        <div className="actions">
          <TileButton
            label="Pass"
            tone="blue"
            data-cy="pass"
            disabled={!yourTurn}
            onClick={props.onPass}
          />
          <TileButton
            label="Play"
            tone="red"
            data-cy="play"
            disabled={!yourTurn || !props.canPlay}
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
          <TileButton label="Play again" tone="red" onClick={props.onNewGame} />
        </section>
      )}
    </>
  )
}
