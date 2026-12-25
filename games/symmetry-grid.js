/* Symmetry Grid: a coloured grid obeys one hidden symmetry; identify it and fill the blank cells.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { n: 5, k: 3, syms: ['h', 'v', 'd', 'r180'], told: true, blanks: [4, 6] },
    medium: { n: 6, k: 3, syms: ['h', 'v', 'd', 'r180'], told: false, blanks: [6, 9] },
    hard: { n: 7, k: 4, syms: ['h', 'v', 'd', 'a', 'r90'], told: false, blanks: [8, 12] },
  };
  const NAMES = {
    h: 'left-right mirror', v: 'top-bottom mirror', d: 'diagonal mirror (top-left to bottom-right)',
    a: 'anti-diagonal mirror (top-right to bottom-left)', r180: 'half-turn rotation (180°)', r90: 'quarter-turn rotation (90°)',
  };
  const PALETTE = ['#e0524d', '#4a8fe7', '#e8c53a', '#4cb87a'];
  const LETTERS = ['A', 'B', 'C', 'D'];

  // One application of the generating transformation.
  function image(sym, n, r, c) {
    switch (sym) {
      case 'h': return [r, n - 1 - c];
      case 'v': return [n - 1 - r, c];
      case 'd': return [c, r];
      case 'a': return [n - 1 - c, n - 1 - r];
      case 'r180': return [n - 1 - r, n - 1 - c];
      default: return [c, n - 1 - r]; // r90
    }
  }
  // Cell indices in the orbit of (r,c) under the symmetry's group.
  function orbit(sym, n, r, c) {
    const out = [r * n + c];
    let [a, b] = image(sym, n, r, c);
    while (a * n + b !== r * n + c) { out.push(a * n + b); [a, b] = image(sym, n, a, b); }
    return out;
  }
  // Does the visible part (-1 = blank) agree with the symmetry? (orbit-wise, union-find free)
  function consistent(sym, n, cells) {
    for (let i = 0; i < n * n; i++) {
      if (cells[i] < 0) continue;
      for (const j of orbit(sym, n, Math.floor(i / n), i % n)) if (cells[j] >= 0 && cells[j] !== cells[i]) return false;
    }
    return true;
  }

  MA.register({
    id: 'symmetry-grid',
    title: 'Symmetry Grid',
    skills: ['spatial', 'pattern-recognition'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Pattern/symmetry rooms (generic)' }],
    summary: 'A coloured grid obeys one hidden mirror or rotation. Name the symmetry and fill in the missing cells.',
    rules: `<p>A square grid of coloured cells follows <b>one</b> symmetry: a mirror (left-right, top-bottom or along a diagonal) or a
      rotation (half-turn, quarter-turn). Some cells are blank. Whatever the symmetry maps onto a blank cell must have the same colour.</p>
      <p>On <i>easy</i> the symmetry is announced. On <i>medium</i> and <i>hard</i> you must first pick it from the list: exactly one
      option is consistent with the visible cells. Choose a colour, click blank cells to paint them, then press Submit.
      A solution counts only if the symmetry <i>and</i> every blank are right.</p>
      <p><b>Technique:</b> test each candidate against pairs of visible cells: find two cells that a symmetry would pair up but that
      have different colours, and that symmetry is out. Cells lying on a mirror line (or the centre) are paired with themselves and
      carry no information. Once the symmetry is fixed, fill each blank from its partner; with a rotation, follow the chain around all four positions.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level], n = cfg.n, N = n * n;
      for (let attempt = 0; attempt < 2000; attempt++) {
        const sym = rng.pick(cfg.syms);
        // Fill each orbit with one random colour.
        const grid = new Array(N).fill(-1);
        for (let i = 0; i < N; i++) {
          if (grid[i] >= 0) continue;
          const col = rng.int(0, cfg.k - 1);
          for (const j of orbit(sym, n, Math.floor(i / n), i % n)) grid[j] = col;
        }
        const want = rng.int(cfg.blanks[0], cfg.blanks[1]);
        const movable = [];
        for (let i = 0; i < N; i++) if (orbit(sym, n, Math.floor(i / n), i % n).length > 1) movable.push(i);
        const blanks = rng.sample(movable, want).sort((a, b) => a - b);
        const cells = grid.slice();
        blanks.forEach((i) => { cells[i] = -1; });
        // Every blank needs a visible partner in its orbit.
        let ok = true;
        for (const i of blanks) {
          if (!orbit(sym, n, Math.floor(i / n), i % n).some((j) => cells[j] >= 0)) { ok = false; break; }
        }
        if (!ok) continue;
        // Exactly one candidate symmetry may fit the visible cells.
        if (!cfg.syms.every((s) => consistent(s, n, cells) === (s === sym))) continue;
        return { n, k: cfg.k, sym, candidates: cfg.syms, told: cfg.told, cells, blanks, grid };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      const n = p.n, N = n * n;
      if (p.grid.length !== N || p.cells.length !== N) return 'bad size';
      // The full grid must be symmetric: each cell equals its image.
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const [a, b] = image(p.sym, n, r, c);
        if (p.grid[r * n + c] !== p.grid[a * n + b]) return 'grid not symmetric';
      }
      const blankSet = new Set(p.blanks);
      for (let i = 0; i < N; i++) {
        if ((p.cells[i] < 0) !== blankSet.has(i)) return 'blank list mismatch';
        if (p.cells[i] >= 0 && p.cells[i] !== p.grid[i]) return 'visible cell differs from solution';
        if (p.grid[i] < 0 || p.grid[i] >= p.k) return 'colour out of range';
      }
      // Pairwise check: only the true symmetry avoids a visible contradiction.
      for (const s of p.candidates) {
        let clash = false;
        for (let r = 0; r < n && !clash; r++) for (let c = 0; c < n; c++) {
          const [a, b] = image(s, n, r, c);
          const x = p.cells[r * n + c], y = p.cells[a * n + b];
          if (x >= 0 && y >= 0 && x !== y) { clash = true; break; }
        }
        if (clash === (s === p.sym)) return 'candidate ' + s + ' wrongly ' + (clash ? 'refuted' : 'allowed');
      }
      // Every blank reaches a visible cell by following the transformation.
      for (const i of p.blanks) {
        let r = Math.floor(i / n), c = i % n, found = false;
        for (let t = 0; t < 4 && !found; t++) {
          [r, c] = image(p.sym, n, r, c);
          if (p.cells[r * n + c] >= 0) found = true;
        }
        if (!found) return 'blank ' + i + ' cannot be deduced';
      }
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const n = p.n;
      const cur = p.cells.slice();
      let brush = 0, guess = p.told ? p.sym : null, done = false;
      const cellEls = [];
      const grid = el('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${n}, 44px)`, gap: '4px', margin: '12px 0' } });
      const paint = (i) => {
        const e = cellEls[i], v = cur[i];
        e.style.background = v >= 0 ? PALETTE[v] : '';
        e.style.color = '#111';
        e.textContent = v >= 0 ? LETTERS[v] : '?';
        e.style.outline = p.cells[i] < 0 ? '2px dashed #888' : '';
      };
      for (let i = 0; i < n * n; i++) {
        const b = el('div', {
          class: 'tile',
          style: { width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, cursor: 'pointer' },
          onclick: () => { if (!done && p.cells[i] < 0) { cur[i] = brush; paint(i); } },
        });
        cellEls.push(b);
        grid.appendChild(b);
        paint(i);
      }
      const brushBtns = PALETTE.slice(0, p.k).map((col, k) => el('button', {
        style: { background: col, color: '#111', fontWeight: 700, minWidth: '40px' },
        onclick: () => { brush = k; markBrush(); },
      }, LETTERS[k]));
      const markBrush = () => brushBtns.forEach((b, k) => { b.style.outline = k === brush ? '3px solid #fff' : ''; });
      markBrush();

      const symBtns = p.candidates.map((s) => el('button', { onclick: () => { if (!done) { guess = s; markSym(); } } }, NAMES[s]));
      const markSym = () => symBtns.forEach((b, k) => { b.style.outline = p.candidates[k] === guess ? '3px solid var(--accent)' : ''; });
      markSym();

      const submit = el('button', { class: 'primary', onclick: finish }, 'Submit');
      root.append(
        p.told
          ? el('div', { class: 'row', style: { fontWeight: 600 } }, 'Symmetry: ' + NAMES[p.sym])
          : el('div', null, el('div', { class: 'muted' }, 'Which symmetry does the grid obey?'), el('div', { class: 'row' }, ...symBtns)),
        el('div', { class: 'row' }, 'Paint with: ', ...brushBtns),
        grid,
        el('div', { class: 'row' }, submit));

      function finish() {
        if (done) return;
        const unfilled = p.blanks.filter((i) => cur[i] < 0).length;
        if (guess === null || unfilled) {
          ctx.setStatus(guess === null ? 'Choose a symmetry first.' : unfilled + ' blank cell(s) still to fill.');
          return;
        }
        done = true;
        const wrong = p.blanks.filter((i) => cur[i] !== p.grid[i]);
        const symOk = guess === p.sym;
        const solved = symOk && wrong.length === 0;
        p.blanks.forEach((i) => { cur[i] = p.grid[i]; paint(i); cellEls[i].style.outline = wrong.includes(i) ? '3px solid #e0524d' : '2px solid #4cb87a'; });
        const detail = (solved ? 'Correct. ' : (symOk ? '' : 'Wrong symmetry. ') + (wrong.length ? wrong.length + ' blank(s) wrong (outlined red, now corrected). ' : ''))
          + 'The grid had a ' + NAMES[p.sym] + '.';
        ctx.report({ solved, score: solved ? 10 : Math.max(0, p.blanks.length - wrong.length) * (symOk ? 1 : 0) / p.blanks.length * 5, detail });
      }
    },
  });
})();
