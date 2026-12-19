# Big Two

Big Two (Cho Dai Di) in the browser: you against 3 bots. Get rid of all your cards first to win.

## How to play

- **Deal.** 4 players get 13 cards each. Cards run 3 (lowest) … K, A, 2 (highest). Suits run ♦ < ♣ < ♥ < ♠.
- **Start.** Whoever holds 3♦ goes first, and the first play must include it.
- **Plays.** A single, a pair, a triple, or a 5-card hand. Follow with the same number of cards and beat the last play, or pass.
- **Lead.** When the other 3 all pass, the last player to play leads anything.
- **Pairs and triples.** Higher number wins; on a tie, the highest suit wins.
- **5-card hands**, weakest to strongest: straight, flush, full house, four of a kind + 1, straight flush.
  - Straights: A-2-3-4-5 is the lowest, then 2-3-4-5-6, up to 10-J-Q-K-A. J-Q-K-A-2 is not a straight.
  - Straights and straight flushes compare by number first, then suit. Flushes compare by suit first.
  - Full houses and four of a kinds compare by the 3 or 4 matching cards.
- **Score.** Losers lose 1 point per card left, ×2 at 10–12 cards, ×3 at 13.

**Your hand.** It's sorted by number when dealt. Click a card to select it; press and drag to move it. "Sort by number" and "Sort by suit" re-sort it, and "Undo" brings back your own order.

## Running it locally

You need Node 22.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5174. `npm run dev` starts the game server on port 3011 and the Vite app on port 5174.

## How it's built

- `shared`: the rules engine and bots, in plain TypeScript. Client and server both use it, so the rules live in one place.
- `server`: Node, Express and Socket.IO. It owns every game, checks every move with the engine, runs the bots, and sends each player only their own cards.
- `client`: React for the menus and buttons, PixiJS (`@pixi/react`) for the table and cards.
- `cypress`: end-to-end tests that play the real game.

## Checks

```bash
npm run typecheck && npm run lint && npm run format:check && npm test
```

```bash
npm run e2e
```

`npm run e2e` starts both servers, runs Cypress, then stops them. `npm run e2e:open` opens the Cypress app instead.
