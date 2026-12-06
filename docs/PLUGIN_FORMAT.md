# Game plugin format

Every game is one self-contained file, `games/<id>.js`, that registers a **generator** with the engine.
A game is never a single fixed puzzle: `generate(rng, level)` must produce a fresh, valid puzzle for any seed.

## Checklist for a new game

1. `make new-game ID=<kebab-id> TITLE="<Title>" SKILLS=a,b SHOW="..." SHOW_GAME="..."`. This copies
   `templates/game.template.js` to `games/<id>.js`, registers it in `games/registry.js`, adds (or promotes an `"idea"`) entry in
   `catalog/catalog.json` and regenerates `catalog/README.md`.
2. Replace the placeholder mechanic and every `TODO` in the plugin and its catalog entry (`make lint` fails while any remain).
3. `make test GAME=<id>`, then `make check`. Optionally `make smoke` (browser render of every game).
4. `make serve` (or `make open`) and play a few rounds on each level.

Claude users: the `add-puzzle` skill in `.claude/skills/` walks through all of this.

## Skeleton (what `templates/game.template.js` expands to)

```js
(function () {
  const MA = window.MindArena;

  MA.register({
    id: 'my-game',                    // kebab-case, same as file name
    title: 'My Game',                 // neutral, original name: never a show's trademarked title
    skills: ['deduction'],            // keys of MindArena.SKILLS in core/engine.js
    inspiredBy: [{ show: 'The Genius', game: 'Original game name (season, match type)' }],
    summary: 'One sentence shown on the home card.',
    rules: '<p>HTML rules.</p><p><b>Technique:</b> how to get better at it.</p>',
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',           // optional

    // PURE function of (rng, level). No DOM, no Math.random, no Date.
    // Must return JSON-serialisable data. Throw only if generation truly fails.
    generate(rng, level) {
      return { /* puzzle data, including the solution/answer if known */ };
    },

    // Self-check used by tests/run.js on 40 seeds per level. Return true or an error string.
    // Recompute the answer independently where you can (e.g. brute-force solver).
    validate(puzzle) { return true; },

    // Draw the puzzle into `root` and wire up interaction. Optionally return a cleanup function
    // (clear timers, remove document-level listeners).
    render(root, puzzle, ctx) {
      // ctx.el(tag, attrs, ...children)      DOM helper (attrs: class, style{}, onclick, html, ...)
      //   (a non-button element with onclick becomes keyboard-usable: tabindex, role=button, Enter/Space)
      // ctx.util.svg(tag, attrs, ...)        SVG helper (same onclick behaviour)
      // ctx.util.pressable(node, label?)     make a node you wire yourself keyboard-usable
      // ctx.util.parseExpr(str)              safe arithmetic parser → {value, numbers, ops, hasParens}
      // ctx.util.sameMultiset(a, b), ctx.util.permutations(arr)
      // ctx.rng                              seeded RNG for runtime randomness (AI moves etc.)
      // ctx.level, ctx.seed, ctx.elapsed()
      // ctx.setStatus(text)                  small status line under the board
      // ctx.info(html)                       neutral banner
      // ctx.report({ solved, score?, detail? })  call exactly once when the attempt ends
      // ctx.newPuzzle()                      jump to a fresh seed
    },
  });
})();
```

## RNG API (`rng` and `ctx.rng`)

`rng()` → float in [0, 1) · `rng.int(lo, hi)` inclusive · `rng.pick(arr)` · `rng.shuffle(arr)` (copy) ·
`rng.sample(arr, k)` · `rng.chance(p)`.

## Design rules

- **Reusable, not one-off.** Randomise values, shapes, layouts and difficulty parameters. The same seed must give the same puzzle
  (URLs like `#/my-game?level=hard&seed=123` are shareable).
- **Always solvable.** Generate from a solution, or verify with a solver and retry. Reject degenerate puzzles (too easy, no decisions).
- **Levels change the thinking, not just the size**: e.g. hidden information on hard, fewer guesses, lures.
- **Teach.** `rules` ends with a *Technique* paragraph; `report.detail` shows the answer or optimal play so a loss is still a lesson.
- **Original work.** Describe mechanics in your own words, use neutral names, draw everything with CSS/SVG. No logos, screenshots,
  show music, character names or copied text.
- **Themeable and accessible.** Use the CSS variables from `docs/DESIGN.md` for surfaces (`var(--cell)`, `var(--well)`, `var(--line)`,
  `var(--text)`), give clickable tiles an `onclick` or `pressable`, and keep the board usable at 360px wide.
- **No dependencies or build step.** Plain ES2019 in a classic script; it must work when `index.html` is opened from disk.
- Keep `generate` fast: under ~200 ms average on hard (the test fails above 1.5 s).
