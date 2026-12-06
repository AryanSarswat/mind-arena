---
name: add-feature
description: Change or extend Mind Arena's shared functionality (app shell, engine helpers, styling, stats, tooling, CI) rather than adding a single game. Use for requests like "add a timer to every game", "track streaks", "new helper", "improve CI".
---

# Add a feature to Mind Arena

## Map

| Area | File(s) | Notes |
|---|---|---|
| Plugin contract, RNG, helpers (`el`, `svg`, `parseExpr`, `permutations`), `SKILLS` | `core/engine.js` | Loaded by the browser *and* by `tests/run.js` in a Node vm: no DOM access at load time. |
| Routing `#/<id>?level=&seed=`, toolbar, result banner, theme toggle, mobile drawer, keyboard shortcuts, `ctx` object, localStorage stats | `core/app.js` + `index.html` | `ctx` is the only API games see: document any new field in `docs/PLUGIN_FORMAT.md`. |
| Styling | `core/style.css`, `docs/DESIGN.md` | Light (paper) and dark (chalkboard) tokens; mobile rules at the bottom. For visual work use the `frontend-design` skill and keep `docs/DESIGN.md` current. |
| Game list | `games/registry.js` | Load order = display order. |
| Catalog | `catalog/catalog.json` → `make catalog` → `catalog/README.md` | JSON is the source of truth. |
| Checks | `tests/run.js`, `tests/smoke.js`, `scripts/lint.js` | Run by `make check` / `make smoke` and CI. |
| Automation | `.github/workflows/*.yml`, `docs/DAILY_TASK.md` | The daily workflow holds the Claude secret: keep it schedule + `workflow_dispatch` only. |

## Rules

1. **No build step, no dependencies, no network.** Plain ES2019 classic scripts; the site must work when `index.html` is opened from disk.
2. **Backwards compatible plugin API.** Every existing game must keep working. Prefer adding optional `ctx` fields or optional plugin
   fields over changing existing ones. If you must change the contract, update all games, the template
   (`templates/game.template.js`), `docs/PLUGIN_FORMAT.md` and the add-puzzle skill in the same change.
3. **Seeds stay reproducible.** Never introduce `Math.random` into puzzle generation.
4. Extend checks when you add behaviour: a new invariant belongs in `scripts/lint.js` or `tests/run.js`.
5. Keep docs current: `README.md`, `CLAUDE.md`, `docs/PLUGIN_FORMAT.md` and the Makefile `help` text.

## Verify

```sh
make check
make smoke        # after `make smoke-setup` once
make serve        # then click through a few games in both themes, on a narrow (mobile) window, and with the keyboard only
```
