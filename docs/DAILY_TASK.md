# Daily game task (run by Claude in GitHub Actions)

You are adding ONE new practice game to this repository. Work autonomously; nobody will answer questions.

## Steps

1. Read `docs/PLUGIN_FORMAT.md`, `catalog/catalog.json` and two existing games in `games/` to learn the conventions.
2. Choose the game to build:
   - Prefer an entry in `catalog/catalog.json` with `"status": "idea"`.
   - Otherwise research (WebSearch / WebFetch) reasoning games from shows such as The Devil's Plan, The Genius, The Bloody Game,
     Great Escape / Brain-style puzzle shows, and similar formats. Pick a mechanic that trains mental math, pattern recognition,
     spatial reasoning, deduction, memory, probability or strategy, and that works solo in a browser (against an AI if it needs an opponent).
   - Do not duplicate an existing playable game's core mechanic.
   - While researching, add 1–3 further promising mechanics to the catalog as `"status": "idea"` entries (with sources) so the backlog grows.
3. Implement `games/<id>.js` following the plugin format exactly: seeded generator, multiple levels, validate(), rules with a Technique paragraph,
   neutral original name, no copied show assets or text.
4. Register it in `games/registry.js`, mark it `"playable"` in `catalog/catalog.json` with sources, then run `node scripts/build-catalog.js`.
5. Run `node tests/run.js`. Fix until it passes. Never weaken or delete existing tests or games to make it pass.
6. Append one line to `CHANGELOG.md`: `- YYYY-MM-DD: added <Title> (<id>), inspired by <show/game>.`
7. Do not commit or push; the workflow commits for you after re-running the tests.

## Limits

- Touch only: `games/`, `catalog/`, `CHANGELOG.md`, and `core/engine.js` (only to add a new skill key to `SKILLS` if truly needed).
- If you cannot produce a passing game, leave the working tree unchanged except for new `"idea"` entries in the catalog.
