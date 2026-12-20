import { useId, useState } from 'react'
import { TileButton } from './TileButton'

const RULES: { title: string; text: string }[] = [
  { title: 'Goal', text: 'Be the first to play every card in your hand.' },
  {
    title: 'Card order',
    text: '3 is the lowest, then up through K and A. 2 is the highest. Suits break ties, low to high: ♦ ♣ ♥ ♠.',
  },
  { title: 'Opening', text: 'Whoever holds the 3♦ goes first and must play it.' },
  {
    title: 'Your turn',
    text: 'Play 1, 2, 3 or 5 cards. You must match the number of cards on the table and beat them, or pass.',
  },
  {
    title: 'Five-card hands',
    text: 'Low to high: straight, flush, full house, four of a kind plus one, straight flush. A-2-3-4-5 is the lowest straight; J-Q-K-A-2 is not allowed. Flushes compare suit first.',
  },
  { title: 'Clearing the table', text: 'When everyone else passes, you lead with anything.' },
  {
    title: 'Scoring',
    text: 'You lose 1 point per card left. Double with 10 or more left, triple with all 13. The winner gets every point the others lose.',
  },
]

/** A "Rules" button that opens a short sheet of how to play. */
export function RulesSheet() {
  const [open, setOpen] = useState(false)
  const titleId = useId()

  return (
    <>
      <button className="icon-button" aria-label="Rules" onClick={() => setOpen(true)}>
        ?
      </button>
      {open && (
        <div
          className="sheet-backdrop"
          onClick={() => setOpen(false)}
          onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
        >
          <section
            className="panel rules"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id={titleId}>How to play</h2>
            <dl>
              {RULES.map((rule) => (
                <div key={rule.title}>
                  <dt>{rule.title}</dt>
                  <dd>{rule.text}</dd>
                </div>
              ))}
            </dl>
            <TileButton
              label="Got it"
              tone="red"
              size="small"
              autoFocus
              onClick={() => setOpen(false)}
            />
          </section>
        </div>
      )}
    </>
  )
}
