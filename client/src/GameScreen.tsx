import type { ReactNode } from 'react'
import { cardLabel, type BotLevel, type PlayerView } from '@big-two/shared'
import { RulesSheet } from './RulesSheet'
import { TileButton } from './TileButton'

export interface GameScreenProps {
  view: PlayerView | null
  error: string | null
  /** Whether the picked cards can be played right now. */
  canPlay: boolean
  botLevel: BotLevel
  muted: boolean
  /** Scores added up over every round so far, by seat. Null before the first round ends. */
  totals: number[] | null
  /** The PixiJS table. Passed in so this screen can be tested without a canvas. */
  table: ReactNode
  /** The sort button for the hand. */
  handTools: ReactNode
  onBotLevelChange: (level: BotLevel) => void
  onNewGame: () => void
  onPlay: () => void
  onPass: () => void
  onHint: () => void
  onToggleMute: () => void
}

const BOT_LEVELS: { value: BotLevel; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'hard', label: 'Hard' },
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

/** A speaker, with a slash through it when the sound is off. */
function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" />
      {muted ? (
        <path d="M13 7.5l4.5 5m0-5l-4.5 5" />
      ) : (
        <path d="M13 7a4 4 0 010 6m2-8.5a7 7 0 010 11" />
      )}
    </svg>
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
          <div className="extras">
            <RulesSheet />
            <button
              className="icon-button"
              aria-label={props.muted ? 'Turn sound on' : 'Turn sound off'}
              onClick={props.onToggleMute}
            >
              <SoundIcon muted={props.muted} />
            </button>
          </div>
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

function turnLabel(view: PlayerView): string {
  if (view.winner !== null)
    return view.winner === view.seat ? 'You won' : `${nameOf(view, view.winner)} won`
  return view.turn === view.seat ? 'Your turn' : `${nameOf(view, view.turn)}'s turn`
}

function TurnStatus({ view }: { view: PlayerView }) {
  const yourTurn = view.turn === view.seat && view.winner === null
  return (
    <div className={`turn${yourTurn ? ' yours' : ''}`}>
      <span className="turn-dot" aria-hidden="true">
        {nameOf(view, view.turn)[0]}
      </span>
      <div>
        <p data-cy="turn-label">{turnLabel(view)}</p>
        <p className="last-play" data-cy="last-play">
          {view.lastPlay
            ? `${nameOf(view, view.lastPlay.seat)} played ${view.lastPlay.combo.cards.map(cardLabel).join(' ')}`
            : view.firstMove
              ? 'Open with a play that includes 3♦'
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
      <main className={`table${yourTurn ? ' your-turn' : ''}`}>{props.table}</main>

      <section className="controls" aria-label="Your move">
        <div className="hand-tools">
          {props.handTools}
          <TileButton label="Hint" data-cy="hint" disabled={!yourTurn} onClick={props.onHint} />
        </div>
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
        <Result {...props} view={view} scores={view.scores} />
      )}
    </>
  )
}

/** The end of a round: who won, and for every seat the cards left, this round's score and the total. */
function Result(props: GameScreenProps & { view: PlayerView; scores: number[] }) {
  const { view, scores } = props
  const totals = props.totals ?? scores
  const cardsLeft = (seat: number) =>
    seat === view.seat
      ? view.hand.length
      : (view.others.find((other) => other.seat === seat)?.cardCount ?? 0)

  return (
    <section className="result panel" aria-label="Result" data-cy="result">
      <h2>{view.winner === view.seat ? 'You win!' : `${nameOf(view, view.winner ?? 0)} wins!`}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Player</th>
            <th scope="col">Cards left</th>
            <th scope="col">Round</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((score, seat) => (
            <tr key={seat} className={seat === view.winner ? 'winner' : undefined}>
              <th scope="row">{nameOf(view, seat)}</th>
              <td>{cardsLeft(seat)}</td>
              <td>{score}</td>
              <td>{totals[seat]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <TileButton label="Play again" tone="red" onClick={props.onNewGame} />
    </section>
  )
}
