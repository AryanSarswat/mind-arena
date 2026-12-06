# Changelog

- 2026-12-06: UI/UX redesign with Anthropic's `frontend-design` skill (vendored in `.claude/skills/frontend-design`, Apache 2.0). Light "paper" and dark "chalkboard" themes with a toggle, phone drawer for the game list, level switch, keyboard shortcuts (`N`, `1`–`4`, `H`, `G`, `?`), keyboard-usable tiles (`ctx.util.pressable`), live result announcements and a solve stamp, ruled home index with progress. Lint rejects hard-coded surface colours in games; the smoke test now checks the `N` shortcut and phone-width overflow. Design notes in `docs/DESIGN.md`.
- 2026-12-06: repo tooling: Makefile, lint, browser smoke test, CI/release workflows, game template + `make new-game`, Claude skills (add-puzzle, add-feature). Site is local-only.
- 2026-12-06: initial batch of 9 games: Triad Hunt, Target Equation, Closest Call, Hex Lines, Balance Order, Code Breaker, Black & White, Square Tiling, Repeat Spotter.
