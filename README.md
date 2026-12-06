# Mind Arena

[![CI](https://github.com/AryanSarswat/mind-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/AryanSarswat/mind-arena/actions/workflows/ci.yml)

Practice the thinking that strategy and deduction game shows test their contestants on. Shows like The Devil's Plan,
The Genius and The Bloody Game cover mental math, pattern recognition, spatial reasoning, deduction, memory and game theory.

Each game here is a **generator**, not a fixed puzzle. Press **New puzzle** for fresh numbers, shapes and layouts in the same
format, at three difficulty levels. The URL holds the puzzle's seed (`#/hex-lines?level=hard&seed=123`), so you can replay a
puzzle exactly.

The site runs **locally only**. It has no server, no build step, no dependencies and no network calls.

## Quick start

```sh
git clone https://github.com/AryanSarswat/mind-arena.git
cd mind-arena
make serve        # http://localhost:8000, or:
make open         # open index.html straight from disk
```

You need Node 20 or newer for the tests and tools, and Python 3 for `make serve`. Your stats are kept in your browser's localStorage.

## Using the site

- **Themes:** light (graph paper) and dark (chalkboard). It follows your system setting until you pick one with the theme button.
- **Keyboard:** `N` new puzzle, `1`–`4` switch level, `H` show or hide the rules, `G` back to the game list, `?` lists the shortcuts.
  Tab moves between tiles and buttons, and Enter or Space picks one. Some games add their own keys (listed in their rules).
- **Phones:** the game list opens from the **Games** button in the top bar.
- **Sharing a puzzle:** **Copy link** copies a URL with the seed, which always deals the same puzzle.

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

The full catalog is in [`catalog/README.md`](catalog/README.md), which is generated from [`catalog/catalog.json`](catalog/catalog.json).
For each game it gives the mechanic, its sources and technique notes. It also lists a backlog of games that are researched but not built yet.
All code, names and visuals here are original. The shows are credited only as the inspiration for each mechanic.

## Commands

| Command | What it does |
|---|---|
| `make serve` / `make open` | Run the site locally |
| `make check` | Run the lint and all generator tests (what CI runs first) |
| `make test GAME=<id>` | Test one game: 40 seeds at every level must be deterministic and valid, and generate quickly |
| `make lint` | Check syntax, that the registry and catalog agree, plugin rules (no `Math.random`, no network, no leftover TODOs, theme colours only) and whitespace |
| `make smoke-setup` then `make smoke` | Render every game at every level in headless Chromium, check the `N` shortcut and phone-width layout in the dark theme, and fail on any page error or overflow |
| `make new-game ID=... TITLE=...` | Create a new game from the template (see below) |
| `make catalog` | Regenerate the catalog README from its JSON |
| `make daily` | Run the daily "add a game" task on your machine with the Claude CLI |

## Adding puzzles and features

- **Template:** [`templates/game.template.js`](templates/game.template.js) is a complete, working plugin with the contract
  explained in comments. `make new-game` copies it, registers the new game, adds it to the catalog and regenerates the catalog README:

  ```sh
  make new-game ID=odd-coin-out TITLE="Odd Coin Out" SKILLS=deduction SHOW="The Devil's Plan" SHOW_GAME="The Scale Game (S1)"
  ```

  Lint fails until you replace every `TODO`, so a half-finished game can't be committed by accident.
- **Plugin contract:** [`docs/PLUGIN_FORMAT.md`](docs/PLUGIN_FORMAT.md).
- **Design:** [`docs/DESIGN.md`](docs/DESIGN.md) has the visual system (tokens, type, layout, accessibility rules).
- **Claude skills:** this repo includes three project skills that Claude Code picks up automatically.
  - [`add-puzzle`](.claude/skills/add-puzzle/SKILL.md) covers picking a mechanic, building the scaffold, implementing it, checking it and recording it.
  - [`add-feature`](.claude/skills/add-feature/SKILL.md) is for shared changes to the engine, UI, stats, tooling or CI.
  - [`frontend-design`](.claude/skills/frontend-design/SKILL.md) is Anthropic's official design skill from
    [anthropics/skills](https://github.com/anthropics/skills), vendored unchanged under its Apache 2.0 license
    (see [`SOURCE.md`](.claude/skills/frontend-design/SOURCE.md)). Use it, with `docs/DESIGN.md`, for any visual change.

  For example, run `claude` in the repo and ask "add the odd-coin weighing game".

## CI/CD

| Workflow | Trigger | What it does |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | push to `main`, PRs, manual | Lint, then generator tests on Node 20 and 22, then the headless browser smoke test |
| [`release.yml`](.github/workflows/release.yml) | pushing a tag `v*` | Runs `make check`, zips the site and attaches it to a GitHub Release, for offline use on any machine |
| [`daily-game.yml`](.github/workflows/daily-game.yml) | daily at 13:17 UTC, manual | Claude Code adds one new game (details below) |

### Daily new game

Once a day, [`anthropics/claude-code-action`](https://github.com/anthropics/claude-code-action) runs Claude Code with
[`docs/DAILY_TASK.md`](docs/DAILY_TASK.md) and the `add-puzzle` skill. Claude takes a game from the catalog backlog or researches
a new format, then builds it as a plugin and adds more ideas to the backlog. The workflow runs `make check` again itself and commits
only if it passes.

**Setup (do this once):** run `claude setup-token` on your machine. Then add the result as a repository secret named `CLAUDE_CODE_OAUTH_TOKEN`
under Settings → Secrets and variables → Actions. If you'd rather pay through the API, use a secret named `ANTHROPIC_API_KEY` instead.

The workflow has only two triggers: its schedule and the manual **Run workflow** button. No push, pull request, issue or comment
can start it, so the secret is never exposed to outside input. Keep it that way if you edit the file.

If you'd rather not use Actions, `make daily` runs the same task on your computer with your local Claude CLI.

## Layout

```
index.html              app shell
core/engine.js          plugin registry, seeded RNG, helpers (expression parser, DOM/SVG)
core/app.js             routing (#/game?level=&seed=), controls, result banner, stats in localStorage
core/style.css          styles (dark theme, mobile layout)
games/*.js              one plugin per game; games/registry.js sets which load and their order
templates/              game.template.js used by `make new-game`
catalog/                catalog.json (source of truth) + generated README.md
docs/                   PLUGIN_FORMAT.md, DAILY_TASK.md
scripts/                build-catalog.js, new-game.js, lint.js
tests/                  run.js (headless generator tests), smoke.js (browser smoke test)
.claude/skills/         add-puzzle, add-feature
.github/workflows/      ci.yml, release.yml, daily-game.yml
```
