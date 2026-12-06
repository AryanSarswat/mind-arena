# Mind Arena

Practice the kind of thinking that strategy/deduction game shows (The Devil's Plan, The Genius, The Bloody Game and similar)
put contestants through: mental math, pattern recognition, spatial reasoning, deduction, memory and game theory.

Every game here is a **generator**, not a fixed puzzle. Press **New puzzle** and you get fresh numbers, shapes and layouts
for the same concept, at three difficulty levels. Each puzzle has a seed in the URL, so you can share or replay an exact one.

**Play:** https://aryansarswat.github.io/mind-arena/ (GitHub Pages), or just open `index.html` in a browser. No install, no build.

## Games

| Game | Trains | Inspired by |
|---|---|---|
| Triad Hunt | pattern recognition | The Genius: Combination ("Hap & Gyul") |
| Target Equation | mental math | The Genius: Expression Auction; The Devil's Plan: Equation Hi-Lo |
| Closest Call | mental math, strategy | The Devil's Plan: Equation Hi-Lo |
| Hex Lines | mental math, memory, spatial | The Devil's Plan: Hexagon (final) |
| Balance Order | deduction, strategy | The Devil's Plan: The Scale Game |
| Code Breaker | deduction | The Devil's Plan: Secret Numbers; number-baseball rounds |
| Black & White | deduction, strategy, probability | The Genius: Black and White |
| Square Tiling | spatial | The Devil's Plan: Laying Grass |
| Repeat Spotter | memory, pattern recognition | The Devil's Plan: Montage |

The full catalog with mechanics, sources, technique notes and a backlog of researched-but-unbuilt games is in
[`catalog/README.md`](catalog/README.md) (generated from [`catalog/catalog.json`](catalog/catalog.json)).

All code, names and visuals are original; the shows are credited only as inspiration for the mechanics.

## Daily automation

`.github/workflows/daily-game.yml` runs once a day (and on demand from the Actions tab). It starts Claude Code via
[`anthropics/claude-code-action`](https://github.com/anthropics/claude-code-action), which follows
[`docs/DAILY_TASK.md`](docs/DAILY_TASK.md): research a new game format (or take one from the catalog backlog), implement it as a
plugin, update the catalog, and run the tests. The workflow re-runs the tests itself and only commits if they pass.

**One-time setup (pick one credential):**

- **Claude Pro/Max subscription:** run `claude setup-token` locally, then add the token as a repository secret named
  `CLAUDE_CODE_OAUTH_TOKEN` (Settings → Secrets and variables → Actions → New repository secret).
- **API billing:** add an Anthropic API key as a secret named `ANTHROPIC_API_KEY`.

Then open the Actions tab, choose **Daily new game** and click **Run workflow** once to check it works.

## Adding a game yourself

See [`docs/PLUGIN_FORMAT.md`](docs/PLUGIN_FORMAT.md). In short: write `games/<id>.js` with a seeded `generate(rng, level)`, a
`validate(puzzle)` self-check and a `render(root, puzzle, ctx)` UI; register it in `games/registry.js`; add it to the catalog; run:

```sh
node tests/run.js          # checks every generator on 40 seeds × every level
node scripts/build-catalog.js
```

## Layout

```
index.html            app shell
core/engine.js        registry, seeded RNG, helpers (expression parser, DOM/SVG)
core/app.js           routing (#/game?level=&seed=), stats in localStorage
games/*.js            one plugin per game; games/registry.js lists them
catalog/              catalog.json (source of truth) + generated README
docs/                 plugin format + daily task instructions
tests/run.js          headless generator tests (plain Node, no deps)
```
