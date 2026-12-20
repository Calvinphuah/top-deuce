import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseCard, type PlayerView } from '@big-two/shared'
import { GameScreen, type GameScreenProps } from './GameScreen'

const view = (overrides: Partial<PlayerView> = {}): PlayerView => ({
  gameId: 'g1',
  seat: 0,
  hand: ['3D', '5C'].map(parseCard),
  others: [
    { seat: 1, name: 'Mei', cardCount: 13 },
    { seat: 2, name: 'Jun', cardCount: 13 },
    { seat: 3, name: 'Ling', cardCount: 13 },
  ],
  turn: 0,
  lastPlay: null,
  firstMove: false,
  passed: [],
  winner: null,
  scores: null,
  log: [],
  ...overrides,
})

function renderScreen(props: Partial<GameScreenProps> = {}) {
  const handlers = {
    onNewGame: vi.fn(),
    onPlay: vi.fn(),
    onPass: vi.fn(),
    onBotLevelChange: vi.fn(),
    onHint: vi.fn(),
    onToggleMute: vi.fn(),
  }
  render(
    <GameScreen
      view={view()}
      error={null}
      canPlay={false}
      muted={false}
      totals={null}
      botLevel="normal"
      table={null}
      handTools={null}
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

describe('GameScreen', () => {
  it('invites you to deal a game when there is none', async () => {
    const { onNewGame } = renderScreen({ view: null })
    expect(screen.getByRole('heading', { name: 'Top Deuce' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Deal the cards' }))
    expect(onNewGame).toHaveBeenCalledOnce()
  })

  it('disables Play until your picked cards can be played', () => {
    renderScreen({ canPlay: false })
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
  })

  it('plays the selected cards on your turn', async () => {
    const { onPlay } = renderScreen({ canPlay: true })
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(onPlay).toHaveBeenCalledOnce()
  })

  it("names whose turn it is and disables both buttons on a bot's turn", () => {
    renderScreen({ view: view({ turn: 1 }), canPlay: true })
    expect(screen.getByText("Mei's turn")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Pass' })).toBeDisabled()
  })

  it('shows the last play, or that the table is clear', () => {
    renderScreen()
    expect(screen.getByText('Table is clear: lead anything')).toBeInTheDocument()
  })

  it('shows server errors as an alert', () => {
    renderScreen({ error: 'You must play when leading' })
    expect(screen.getByRole('alert')).toHaveTextContent('You must play when leading')
  })

  it('tells you the opening play needs the 3 of diamonds', () => {
    renderScreen({ view: view({ firstMove: true }) })
    expect(screen.getByText('Open with a play that includes 3♦')).toBeInTheDocument()
  })

  it('offers a hint on your turn', async () => {
    const { onHint } = renderScreen()
    await userEvent.click(screen.getByRole('button', { name: 'Hint' }))
    expect(onHint).toHaveBeenCalledOnce()
  })

  it("disables the hint on a bot's turn", () => {
    renderScreen({ view: view({ turn: 1 }) })
    expect(screen.getByRole('button', { name: 'Hint' })).toBeDisabled()
  })

  it('turns the sound off and on', async () => {
    const { onToggleMute } = renderScreen()
    await userEvent.click(screen.getByRole('button', { name: 'Turn sound off' }))
    expect(onToggleMute).toHaveBeenCalledOnce()
  })

  it('opens and closes the rules', async () => {
    renderScreen()
    await userEvent.click(screen.getByRole('button', { name: 'Rules' }))
    expect(screen.getByRole('dialog', { name: 'How to play' })).toHaveTextContent(
      '2 is the highest',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows cards left, round score and running total for every seat when the game ends', () => {
    const others = [
      { seat: 1, name: 'Mei', cardCount: 1 },
      { seat: 2, name: 'Jun', cardCount: 0 },
      { seat: 3, name: 'Ling', cardCount: 13 },
    ]
    renderScreen({
      view: view({ winner: 2, turn: 2, scores: [-2, -1, 42, -39], others }),
      totals: [-7, -1, 38, -39],
    })
    const result = screen.getByRole('region', { name: 'Result' })
    expect(result).toHaveTextContent('Jun wins!')
    expect(screen.getAllByRole('button', { name: 'Play again' })).toHaveLength(1)
    expect(screen.getByRole('row', { name: 'You 2 -2 -7' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Jun 0 42 38' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Ling 13 -39 -39' })).toBeInTheDocument()
  })

  it('starts a new game at the chosen level', async () => {
    const { onNewGame, onBotLevelChange } = renderScreen()
    await userEvent.click(screen.getByRole('radio', { name: 'Hard' }))
    expect(onBotLevelChange).toHaveBeenCalledWith('hard')
    await userEvent.click(screen.getByRole('button', { name: 'New game' }))
    expect(onNewGame).toHaveBeenCalledOnce()
  })
})
