# Mind Arena design notes

The UI was redesigned on 2026-12-06 with Anthropic's `frontend-design` skill (vendored in
[`.claude/skills/frontend-design`](../.claude/skills/frontend-design/SOURCE.md)). This file records the decisions so later
changes stay consistent. Read it before restyling anything.

## Brief

- **Subject:** a private practice gym for the reasoning games seen on strategy game shows.
- **Audience:** one person (and maybe friends) practising on a laptop or phone, often in short sessions.
- **Primary job:** get to a fresh puzzle fast, think clearly while solving, and learn from the result.

## Concept: scratch paper and chalkboard

Puzzles are worked out on paper. The light theme is a sheet of graph paper with ballpoint-blue ink and a highlighter for
selection; the dark theme is a green-slate chalkboard with chalk-yellow. Both come from one token set in `core/style.css`,
so a game that uses the variables works in both.

| Token | Paper (light) | Chalkboard (dark) | Use |
|---|---|---|---|
| `--bg` / `--grid` | `#f4f7f8` / `#dde7ee` | `#18231f` / `#1f2c27` | Page and its 24px grid |
| `--panel` / `--panel2` | `#ffffff` / `#eef3f6` | `#1f2b27` / `#283832` | Sheets, raised controls |
| `--well` / `--cell` | `#e4ebf0` / `#d3dee6` | `#142019` / `#31443c` | Logs and boards / empty board cells |
| `--text` / `--muted` | `#16212b` / `#53616e` | `#eef2ec` / `#a8b8af` | Ink / pencil (both pass WCAG AA on panels) |
| `--accent` | `#1f5fad` | `#f2d06b` | Primary actions, targets, focus ring |
| `--good` / `--bad` / `--info` | green / red / blue | lighter tints | Results, log lines |
| `--sel-fill` `--good-fill` `--bad-fill` | pale fills | deep fills | Board cell states |

**Type:** the system UI face for reading; a rounded display stack (`ui-rounded`, SF Pro Rounded, Nunito) for headings and
the brand, because puzzle numbers and tiles feel like game pieces. Numbers use tabular figures. Monospace only for real logs
and the seed. No web fonts: the site must work offline.

**Layout:** a sticky top bar (brand, games drawer on phones, shortcuts, theme), a sidebar index of games with skill filters,
and a main column. Game pages: title and source, a toolbar (New puzzle, level switch, copy link), collapsible rules, then the
board on a sheet with a hard ink border and offset shadow. The home page is a ruled index, not a grid of identical cards.

**The one bold moment:** finishing a puzzle stamps the result banner with a rubber-stamp mark ("Solved" or "Missed").
Everything else stays quiet: no entrance animations, no decorative gradients.

## Quality floor (checked by `make smoke` where possible)

- Works from 320px wide; no sideways page scrolling at phone width (smoke test checks every game at 360px, dark theme).
- Every action is reachable by keyboard: tiles and SVG cells are `role="button"` with Enter/Space (`ctx.util.pressable`,
  applied automatically by `ctx.el`/`ctx.util.svg` when you pass `onclick`). Visible `:focus-visible` ring.
- Shortcuts: `N` new puzzle, `1`–`4` level, `H` rules, `G` game list, `?` help. Ignored while typing in a field.
- Results and status lines are `aria-live`; focus moves to **Next puzzle** after a result.
- `prefers-reduced-motion` turns off the stamp animation; `prefers-color-scheme` picks the theme unless the user chose one.

## Rules for games

- Colour boards with the variables above (`var(--cell)`, `var(--well)`, `var(--line)`, `var(--text)`, `var(--accent)`),
  never fixed surface hex values. `make lint` rejects the old dark-theme surface colours.
- Fixed colours are fine for game content that must look the same in both themes (coloured cubes, black and white tiles).
- Use `ctx.el(..., { onclick })` for clickable tiles, or `ctx.util.pressable(node, label)` if you attach listeners yourself.
