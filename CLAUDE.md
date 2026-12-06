# Mind Arena: notes for Claude

Static, dependency-free site of randomized reasoning-game generators. Open `index.html` directly; no build step.

- Game plugins live in `games/<id>.js` and must follow `docs/PLUGIN_FORMAT.md`. Register new ids in `games/registry.js`.
- `catalog/catalog.json` is the source of truth for the catalog; regenerate `catalog/README.md` with `node scripts/build-catalog.js`.
- Tests: `node tests/run.js [id]` (pure Node, no npm install). Must pass before committing.
- Use neutral, original names and art. Never copy show branding, logos, screenshots or rule text verbatim.
- The daily automation follows `docs/DAILY_TASK.md`.
