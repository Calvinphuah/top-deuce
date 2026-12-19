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
  }
  render(
    <GameScreen
      view={view()}
      error={null}
      selectedCount={0}
      playHint="pick cards"
      botLevel="easy"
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
    expect(screen.getByRole('heading', { name: 'Big Two' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Deal the cards' }))
    expect(onNewGame).toHaveBeenCalledOnce()
  })

  it('disables Play until a card is selected', () => {
    renderScreen({ selectedCount: 0 })
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled()
  })

  it('shows what your selection makes on the Play button', () => {
    renderScreen({ selectedCount: 2, playHint: 'pair' })
    expect(screen.getByRole('button', { name: 'Play' })).toHaveAccessibleDescription('pair')
  })

  it('plays the selected cards on your turn', async () => {
    const { onPlay } = renderScreen({ selectedCount: 1 })
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(onPlay).toHaveBeenCalledOnce()
  })

  it("names whose turn it is and disables both buttons on a bot's turn", () => {
    renderScreen({ view: view({ turn: 1 }), selectedCount: 1 })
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

  it('lists every seat score when the game ends', () => {
    renderScreen({ view: view({ winner: 2, turn: 2, scores: [-2, -1, 0, -26] }) })
    const result = screen.getByRole('region', { name: 'Result' })
    expect(result).toHaveTextContent('Jun wins!')
    expect(screen.getAllByRole('button', { name: 'Play again' })).toHaveLength(1)
    expect(result).toHaveTextContent('You-2')
    expect(result).toHaveTextContent('Ling-26')
  })

  it('starts a new game at the chosen level', async () => {
    const { onNewGame, onBotLevelChange } = renderScreen()
    await userEvent.selectOptions(screen.getByLabelText('Bots'), 'normal')
    expect(onBotLevelChange).toHaveBeenCalledWith('normal')
    await userEvent.click(screen.getByRole('button', { name: 'New game' }))
    expect(onNewGame).toHaveBeenCalledOnce()
  })
})
