# Mind Arena: notes for Claude

Static, dependency-free site of randomized reasoning-game generators, inspired by shows like The Devil's Plan and The Genius.
It is **run locally only** (`make serve` or `make open`). Do not add GitHub Pages, hosting, analytics or any network calls.

## Commands (see `make help`)

- `make serve` / `make open`: run the site locally (port 8000) or open `index.html` from disk.
- `make check`: lint + generator tests. Must pass before every commit.
- `make test GAME=<id>`: tests for one game. `make smoke` (after `make smoke-setup`): headless browser render of every game, plus the `N` shortcut and a phone-width dark-theme overflow check.
- `make new-game ID=... TITLE=... SKILLS=... SHOW=... SHOW_GAME=...`: scaffold a game from `templates/game.template.js`.
- `make catalog`: regenerate `catalog/README.md` from `catalog/catalog.json` (the source of truth).

## Conventions

- Adding a game: follow `.claude/skills/add-puzzle/SKILL.md` and `docs/PLUGIN_FORMAT.md`. Every game is a seeded generator, never a one-off.
- Changing shared code (engine, app shell, styling, tooling, CI): follow `.claude/skills/add-feature/SKILL.md`; keep the plugin API backwards compatible.
- Visual or UX changes: read `docs/DESIGN.md` and use `.claude/skills/frontend-design` (Anthropic, Apache 2.0, vendored unchanged; credit in its `SOURCE.md`).
- Games colour boards with theme variables (`var(--cell)`, `var(--well)`, `var(--line)`, `var(--text)`), so light and dark both work; clickable non-buttons need `onclick` via `ctx.el` or `ctx.util.pressable`.
- No build step, no dependencies, no `Math.random` in generators (use `rng` / `ctx.rng`), no network access.
- Neutral, original names and art. Never copy show branding, logos, screenshots or rule text verbatim.
- Keep `README.md`, this file, `docs/`, the Makefile help and `CHANGELOG.md` current with any change.

## CI/CD

- `ci.yml`: lint, tests on Node 20/22, browser smoke test, on push to main and PRs.
- `release.yml`: tag `v*` → offline zip of the site attached to a GitHub Release.
- `daily-game.yml`: schedule + manual dispatch **only** (it holds the Claude secret); runs `docs/DAILY_TASK.md`, commits only if `make check` passes.
