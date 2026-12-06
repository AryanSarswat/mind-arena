---
name: add-puzzle
description: Add a new randomized puzzle/game to Mind Arena (a generator plugin in games/), from a show format, a catalog backlog idea, or the user's own design. Use for "add a game", "new puzzle", "build the <X> game", or the daily task.
---

# Add a puzzle to Mind Arena

Every puzzle is a **generator plugin**: one seeded `generate(rng, level)` that yields a fresh, solvable puzzle for any seed,
plus `validate` and `render`. Never add a one-off puzzle. The contract is in `docs/PLUGIN_FORMAT.md`; read it first.

## 1. Choose and understand the mechanic

- Source order: the user's request → a `"status": "idea"` entry in `catalog/catalog.json` → research (WebSearch/WebFetch)
  on The Devil's Plan, The Genius, The Bloody Game and similar reasoning shows.
- Write down, in your own words: the rules, the skill it trains (a key of `MindArena.SKILLS` in `core/engine.js`),
  what makes it *hard*, and how a solo browser version works (an AI opponent if it needs one).
- Check it doesn't duplicate an existing game's core mechanic (`ls games/`, the catalog).

## 2. Scaffold

```sh
make new-game ID=<kebab-id> TITLE="<Neutral Title>" SKILLS=<skill>[,<skill>] SHOW="<Show>" SHOW_GAME="<original game, season>"
```

This copies `templates/game.template.js` to `games/<id>.js` (a working placeholder), registers it in `games/registry.js`,
adds or promotes its catalog entry and regenerates `catalog/README.md`. Lint fails until every `TODO` is replaced, on purpose.

## 3. Implement

- **generate**: pure, uses only `rng` (never `Math.random`/`Date`), returns JSON data including the answer. Guarantee solvability:
  build from a solution, or run a solver and retry. Reject degenerate puzzles (nothing to decide, trivially easy).
- **levels**: easy/medium/hard should change the *thinking* (hidden info, fewer tries, lures, time pressure), not just size.
- **validate**: recompute the answer independently (brute force is fine) and compare; return `true` or an error string.
- **render**: build the UI with `ctx.el` / `ctx.util.svg`, reuse classes from `core/style.css` (`tile`, `row`, `log`, `primary`).
  Colour boards with theme variables (`var(--cell)`, `var(--well)`, `var(--line)`, `var(--text)`, `var(--accent)`) so light and
  dark themes both work (see `docs/DESIGN.md`). Clickable tiles: pass `onclick` to `ctx.el` / `ctx.util.svg` (keyboard support is
  automatic) or call `ctx.util.pressable(node, label)`. Avoid keys `N`, `G`, `H`, `?` and digits `1`–`4` for game shortcuts.
  Call `ctx.report({ solved, score, detail })` exactly once; `detail` should reveal the answer/optimal play so a loss teaches.
  Return a cleanup function if you add timers or `document` listeners. Use `ctx.rng` for AI moves.
- **rules** HTML ends with a `<b>Technique:</b>` paragraph.
- Fill the catalog entry: `sources` (show, season, game, notes), `mechanic`, `practice`. Then `make catalog`.
- Originality: neutral name, CSS/SVG visuals, mechanics paraphrased. No logos, screenshots, character names or copied text.

## 4. Verify

```sh
make test GAME=<id>   # 40 seeds × every level: deterministic, JSON-stable, validate() passes, fast
make check            # lint + all tests
make smoke            # optional, needs `make smoke-setup` once: renders every game in headless Chromium
```

Fix failures in your game; never weaken tests, lint rules or other games. If a browser is available, `make serve` and play each level once.

## 5. Record

- Append to `CHANGELOG.md`: `- YYYY-MM-DD: added <Title> (<id>), inspired by <show/game>.`
- If you found other promising mechanics while researching, add them to the catalog as `"status": "idea"` with sources.
- Update the games table in `README.md`.
