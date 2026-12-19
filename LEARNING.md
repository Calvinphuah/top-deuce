# Learning TypeScript and React with Big Two

Read the files in this order. Each step explains one idea using real lines from this game, then gives you one small change to try. Run `npm test` after each change to see what breaks.

## Part 1: TypeScript (the rules engine)

### 1. Types describe your data: `shared/src/cards.ts`

- [cards.ts:1](shared/src/cards.ts:1) `type Suit = 'D' | 'C' | 'H' | 'S'` is a **union of literal types**. A `Suit` can only be one of those 4 strings, so a typo like `'X'` is a compile error, not a bug at runtime.
- [cards.ts:5](shared/src/cards.ts:5) `interface Card { rank; suit }` describes the shape of an object. Every function that takes a `Card` gets autocomplete and checking for free.
- [tsconfig.base.json:6](tsconfig.base.json:6) `strict` and `noUncheckedIndexedAccess` make TypeScript careful. With them on, `hand[0]` has type `Card | undefined`, because the array might be empty. That's why you'll see `cards[0]!` in places: the `!` says "I know this exists".

**Worked example:** `cardValue` gives one number per card, `rank * 4 + suit`. So 3♦ = 3×4+0 = 12, 3♠ = 3×4+3 = 15, and 4♦ = 4×4+0 = 16. A bigger number always beats a smaller one.

**Try it:** add a `cardValue(parseCard('15S'))` check to `cards.test.ts` that expects `63`.

### 2. Returning "this or nothing": `shared/src/combos.ts`

- [combos.ts:78](shared/src/combos.ts:78) `classify(cards): Combo | null`. The return type says a play might be invalid. Callers must check for `null` before using the result, and TypeScript forces them to.
- [combos.ts:79](shared/src/combos.ts:79) A `switch` on `cards.length` maps 1, 2, 3 and 5 cards to their combos. Every other length returns `null`.
- [combos.ts:95](shared/src/combos.ts:95) `beats(next, previous)` compares the hand type first, then the key.

**Try it:** in `combos.test.ts`, write a test proving a pair of 2s beats a pair of aces.

### 3. Discriminated unions and immutable updates: `shared/src/game.ts`

- [game.ts:29](shared/src/game.ts:29) `Move = { type: 'play'; cards } | { type: 'pass' }`. This is a **discriminated union**: the `type` field tells TypeScript which shape you have. After `if (move.type === 'pass')`, TypeScript knows there's no `cards` field.
- [game.ts:31](shared/src/game.ts:31) `MoveResult` works the same way: `ok: true` comes with a `state`, `ok: false` comes with an `error`.
- [game.ts:121](shared/src/game.ts:121) `'error' in checked` is another way to narrow a union.
- [game.ts:130](shared/src/game.ts:130) `{ ...state, turn: … }` makes a **new** object instead of changing the old one. That's why a rejected move can never half-change a game, and it's the same habit React needs.

**Try it:** change the error text "You must play when leading", run `npm test`, and watch which test fails.

## Part 2: React (the client)

### 4. Components and props: `client/src/GameScreen.tsx`

- [GameScreen.tsx:4](client/src/GameScreen.tsx:4) `GameScreenProps` is the component's input, typed like any function's arguments.
- [GameScreen.tsx:20](client/src/GameScreen.tsx:20) A component is just a function that returns JSX. This one holds **no state**: it only shows what it's given. That's why [GameScreen.test.tsx](client/src/GameScreen.test.tsx) can test it with plain props.
- [GameScreen.tsx:49](client/src/GameScreen.tsx:49) `{error && <p>…</p>}` renders something only when the value is truthy.
- [GameScreen.tsx:79](client/src/GameScreen.tsx:79) `disabled={!yourTurn || selectedCount === 0}`. The button's state is **worked out from the data** on every render, never stored separately.
- [GameScreen.tsx:91](client/src/GameScreen.tsx:91) `.map()` turns an array into a list. Each item needs a stable `key`.

**Try it:** show "(N selected)" next to the Play button using `selectedCount`.

### 5. State, effects and custom hooks: `client/src/useGame.ts`

- [useGame.ts:17](client/src/useGame.ts:17) `useState` holds values that change over time. Calling a setter re-renders the component.
- [useGame.ts:22](client/src/useGame.ts:22) `useEffect` is for talking to things **outside** React, here the Socket.IO connection. It subscribes on mount…
- [useGame.ts:43](client/src/useGame.ts:43) …and unsubscribes in its cleanup, with the same named function (Socket.IO's React guide).
- [useGame.ts:50](client/src/useGame.ts:50) `selected` is **derived during render**: it's the selected ids still in your hand. No effect is needed to "keep it in sync" (React docs: "You Might Not Need an Effect").
- [useGame.ts:58](client/src/useGame.ts:58) `setSelectedIds((current) => …)` is an **updater function**. Use it when the next value depends on the previous one.
- A **custom hook** is a function starting with `use` that calls other hooks. It shares logic, not state.

**Try it:** add a `log` value to the hook's return, then show the last 3 log lines on the screen.

### 6. Derived state again: `client/src/table/useHandOrder.ts`

- [useHandOrder.ts:7](client/src/table/useHandOrder.ts:7) The hook stores only the order _you_ chose.
- [useHandOrder.ts:11](client/src/table/useHandOrder.ts:11) The order shown is calculated from that saved order and your current hand, so played cards drop out with no extra code.

**Try it:** add a "Sort high to low" mode, with a test in `handOrder.test.ts` first.

### 7. Putting it together: `client/src/App.tsx`

- [App.tsx:9](client/src/App.tsx:9) and [App.tsx:10](client/src/App.tsx:10) call the two hooks, and [App.tsx:45](client/src/App.tsx:45) passes their values down to `GameScreen` as props. Data flows **down** through props; actions flow **up** through callbacks like `onPlay`.

## Part 3: PixiJS (the table)

### 8. React drawing on a canvas: `client/src/table/Table.tsx` and `CardSprite.tsx`

- [Table.tsx:17](client/src/table/Table.tsx:17) `extend({ Container, Graphics, Text })` registers the Pixi classes, so you can write `<pixiContainer>`, `<pixiGraphics>` and `<pixiText>`.
- [Table.tsx:48](client/src/table/Table.tsx:48) `<Application resizeTo={parentRef}>` makes the canvas follow its parent's size.
- [CardSprite.tsx:48](client/src/table/CardSprite.tsx:48) The `draw` callback is wrapped in `useCallback`, so Pixi only redraws a card when `selected` changes.
- [CardSprite.tsx:18](client/src/table/CardSprite.tsx:18) Text styles live outside the component, so Pixi doesn't rebuild text on every render.
- [Table.tsx:159](client/src/table/Table.tsx:159) `useTick` runs every frame. The animation moves the container through a ref ([Table.tsx:163](client/src/table/Table.tsx:163)) instead of setting state, so React doesn't re-render 60 times a second.
- [Table.tsx:185](client/src/table/Table.tsx:185) Drag uses a ref for the live pointer, and state only for what's drawn. The pure logic lives in `drag.ts`, which has its own tests.

**Try it:** make selected cards lift 30px instead of 20px (`SELECTED_LIFT` in `CardSprite.tsx`).

## Part 4: Tests

- **Vitest** (`*.test.ts`): fast tests for pure logic. Start with [game.test.ts](shared/src/game.test.ts).
- **Socket tests** ([socket.test.ts](server/src/socket.test.ts)): a real server and client talking over a real socket.
- **Cypress** ([game.cy.ts](cypress/e2e/game.cy.ts)): a real browser playing the real game. It finds buttons by `data-cy`, and uses `window.__bigTwo` for what it can't click inside the canvas.

**Try it:** run `npm run e2e:open` to watch Cypress play the game.
