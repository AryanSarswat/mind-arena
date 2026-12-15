/* Equal Lines: complete a partly filled grid with the given numbers so every row, column and diagonal has the same sum.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // Base magic squares (values 1..n*n). Dihedral symmetries and an affine map (a + d*v) keep them magic.
  const BASE = {
    3: [[2, 7, 6], [9, 5, 1], [4, 3, 8]],
    4: [[16, 3, 2, 13], [5, 10, 11, 8], [9, 6, 7, 12], [4, 15, 14, 1]],
  };
  // easy: 3x3, 1..9, line sum shown. medium: 3x3, shifted/scaled values, sum hidden. hard: 4x4, sum hidden, few givens.
  const CFG = {
    easy: { n: 3, affine: false, showSum: true, givens: 4 },
    medium: { n: 3, affine: true, showSum: false, givens: 3 },
    hard: { n: 4, affine: true, showSum: false, givens: 7 },
  };
  const MAX_TRIES = 3;

  function transform(sq, t) {
    const n = sq.length;
    let g = sq.map((r) => r.slice());
    if (t & 1) g = g.map((r) => r.slice().reverse());
    if (t & 2) g = g.slice().reverse();
    if (t & 4) g = g[0].map((_, c) => g.map((r) => r[c]));
    return g.length === n ? g : sq;
  }

  // Count solutions (up to `limit`) of a partial grid; cells are values or 0. `vals` are the numbers to use once each.
  function countSolutions(grid, vals, limit) {
    const n = grid.length;
    const S = vals.reduce((a, b) => a + b, 0) / n;
    const g = grid.map((r) => r.slice());
    const used = new Set();
    g.forEach((r) => r.forEach((v) => { if (v) used.add(v); }));
    const free = vals.filter((v) => !used.has(v));
    const cells = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!g[r][c]) cells.push([r, c]);
    let count = 0;
    function lineOk(cellsOfLine) {
      let sum = 0, empty = 0;
      for (const [r, c] of cellsOfLine) { sum += g[r][c]; if (!g[r][c]) empty++; }
      return empty === 0 ? sum === S : sum < S;
    }
    const rows = [], cols = [];
    for (let i = 0; i < n; i++) {
      rows.push(Array.from({ length: n }, (_, j) => [i, j]));
      cols.push(Array.from({ length: n }, (_, j) => [j, i]));
    }
    const d1 = Array.from({ length: n }, (_, i) => [i, i]);
    const d2 = Array.from({ length: n }, (_, i) => [i, n - 1 - i]);
    function ok(r, c) {
      if (!lineOk(rows[r]) || !lineOk(cols[c])) return false;
      if (r === c && !lineOk(d1)) return false;
      if (r + c === n - 1 && !lineOk(d2)) return false;
      return true;
    }
    const taken = new Array(free.length).fill(false);
    function rec(k) {
      if (count >= limit) return;
      if (k === cells.length) { count++; return; }
      const [r, c] = cells[k];
      for (let i = 0; i < free.length; i++) {
        if (taken[i] || (i > 0 && free[i] === free[i - 1] && !taken[i - 1])) continue;
        taken[i] = true; g[r][c] = free[i];
        if (ok(r, c)) rec(k + 1);
        g[r][c] = 0; taken[i] = false;
      }
    }
    // the given cells themselves must already be consistent
    for (let i = 0; i < n; i++) if (!lineOk(rows[i]) || !lineOk(cols[i])) return 0;
    if (!lineOk(d1) || !lineOk(d2)) return 0;
    rec(0);
    return count;
  }

  MA.register({
    id: 'magic-square-fill',
    title: 'Equal Lines',
    skills: ['mental-math', 'deduction'],
    inspiredBy: [{ show: 'The Genius', game: 'Number-grid deduction matches (generic)' }],
    summary: 'Fill the empty cells so every row, column and diagonal adds up to the same total.',
    rules: `<p>A square grid is partly filled. Below it is a tray with the remaining numbers: use <b>each number exactly once</b>.
      Click a number in the tray, then an empty cell, to place it; click a placed number to take it back.
      When you press <b>Check</b>, every row, every column and both main diagonals must have the <b>same sum</b>.
      The puzzle has exactly one solution. You get ${MAX_TRIES} checks before the answer is revealed.</p>
      <p>On easy the line sum is shown. On medium and hard it is hidden, and the numbers are no longer simply 1, 2, 3...</p>
      <p><b>Technique:</b> the line sum is (total of all numbers) ÷ (size of the grid), so compute it first. Then find the line with the
      fewest blanks: its missing cells must add up to (line sum − the numbers already there), so one blank gives a number immediately.
      In a 3×3 square the centre cell is always the line sum ÷ 3, and the cells shared by many lines (centre, corners) are the most constrained.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const n = cfg.n;
      const a = cfg.affine ? rng.int(0, 12) : 0;
      const d = cfg.affine ? rng.int(1, 4) : 1;
      let sq = transform(BASE[n], rng.int(0, 7));
      sq = sq.map((r) => r.map((v) => a + d * (v - 1) + 1));
      const vals = [].concat(...sq).sort((x, y) => x - y);
      const sum = vals.reduce((x, y) => x + y, 0) / n;
      // start with everything given, then blank cells in random order while the solution stays unique
      const grid = sq.map((r) => r.slice());
      const order = rng.shuffle([].concat(...sq.map((r, i) => r.map((_, j) => [i, j]))));
      let givens = n * n;
      for (const [i, j] of order) {
        if (givens <= cfg.givens) break;
        const keep = grid[i][j];
        grid[i][j] = 0;
        if (countSolutions(grid, vals, 2) === 1) givens--; else grid[i][j] = keep;
      }
      return { n, grid, solution: sq, values: vals, sum, showSum: cfg.showSum, tries: MAX_TRIES };
    },

    validate(p) {
      const n = p.n;
      if (!(p.grid.length === n && p.solution.length === n)) return 'bad size';
      const flat = [].concat(...p.solution);
      if (flat.slice().sort((x, y) => x - y).join() !== p.values.join()) return 'solution does not use the values';
      const lines = [];
      for (let i = 0; i < n; i++) {
        lines.push(p.solution[i].reduce((x, y) => x + y, 0));
        lines.push(p.solution.reduce((s, r) => s + r[i], 0));
      }
      lines.push(p.solution.reduce((s, r, i) => s + r[i], 0), p.solution.reduce((s, r, i) => s + r[n - 1 - i], 0));
      if (!lines.every((s) => s === p.sum)) return 'lines do not all equal the sum';
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (p.grid[i][j] && p.grid[i][j] !== p.solution[i][j]) return 'given cell disagrees with solution';
      }
      if (!p.grid.some((r) => r.some((v) => !v))) return 'nothing to fill in';
      const cnt = countSolutions(p.grid, p.values, 2);
      return cnt === 1 || 'solution count is ' + cnt;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const n = p.n;
      const cur = p.grid.map((r) => r.slice());
      let selected = null, wrong = 0, done = false;
      const cellEls = [];
      const trayEl = el('div', { class: 'row', style: { margin: '12px 0' } });
      const sumsEl = el('div', { class: 'muted', style: { margin: '6px 0' } });
      const checkBtn = el('button', { class: 'primary', onclick: check }, 'Check');
      const giveUp = el('button', { onclick: () => finish(false, true) }, 'Give up');
      const gridEl = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(' + n + ', 56px) auto', gap: '6px', alignItems: 'center', justifyContent: 'center', margin: '10px 0' } });

      function usedSet() {
        const s = new Set();
        cur.forEach((r) => r.forEach((v) => { if (v) s.add(v); }));
        return s;
      }
      function sums() {
        const rows = cur.map((r) => r.reduce((a, b) => a + b, 0));
        const cols = cur[0].map((_, c) => cur.reduce((a, r) => a + r[c], 0));
        const d1 = cur.reduce((a, r, i) => a + r[i], 0), d2 = cur.reduce((a, r, i) => a + r[n - 1 - i], 0);
        return { rows, cols, d1, d2 };
      }
      function refresh() {
        const used = usedSet();
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const c = cellEls[i][j], v = cur[i][j];
          c.textContent = v ? String(v) : '';
          c.style.opacity = v && !p.grid[i][j] ? '0.85' : '1';
          c.style.fontStyle = v && !p.grid[i][j] ? 'italic' : 'normal';
          c.style.outline = !v && selected !== null ? '2px dashed #888' : 'none';
        }
        trayEl.textContent = '';
        p.values.forEach((v, idx) => {
          if (used.has(v)) return;
          const t = el('div', { class: 'tile' + (selected === v ? ' sel' : ''), style: { minWidth: '44px', textAlign: 'center', cursor: 'pointer', fontWeight: 700 }, onclick: () => { if (!done) { selected = selected === v ? null : v; refresh(); } } }, String(v));
          t.dataset.idx = String(idx);
          trayEl.appendChild(t);
        });
        const s = sums();
        sumsEl.textContent = 'Rows: ' + s.rows.join(', ') + '  ·  Columns: ' + s.cols.join(', ') + '  ·  Diagonals: ' + s.d1 + ', ' + s.d2 +
          (p.showSum ? '   (target ' + p.sum + ')' : '') + '   ·  Checks left: ' + (p.tries - wrong);
      }
      function cellClick(i, j) {
        if (done || p.grid[i][j]) return;
        if (cur[i][j]) { cur[i][j] = 0; selected = null; }
        else if (selected !== null) { cur[i][j] = selected; selected = null; }
        refresh();
      }
      function finish(solved, gaveUp) {
        if (done) return;
        done = true;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) cur[i][j] = p.solution[i][j];
        selected = null;
        refresh();
        const sol = p.solution.map((r) => r.join(' ')).join(' / ');
        ctx.report({
          solved, score: solved ? p.tries - wrong : 0,
          detail: 'Every line sums to <b>' + p.sum + '</b> (the total of all numbers, ' + p.sum * n + ', divided by ' + n + '). Solution: ' + sol + '.' +
            (gaveUp ? ' You gave up.' : ''),
        });
      }
      function check() {
        if (done) return;
        if (usedSet().size < p.values.length) { ctx.setStatus('Place every number first.'); return; }
        const s = sums();
        const all = s.rows.concat(s.cols, [s.d1, s.d2]);
        if (all.every((x) => x === p.sum)) { finish(true, false); return; }
        wrong++;
        const bad = all.filter((x) => x !== p.sum).length;
        if (wrong >= p.tries) { finish(false, false); return; }
        ctx.setStatus(bad + ' of ' + all.length + ' lines have the wrong sum. Try again.');
        refresh();
      }

      for (let i = 0; i < n; i++) {
        cellEls.push([]);
        for (let j = 0; j < n; j++) {
          const given = !!p.grid[i][j];
          const c = el('div', { class: 'tile', style: { width: '56px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: given ? 800 : 600, cursor: given ? 'default' : 'pointer', background: given ? undefined : 'transparent' }, onclick: () => cellClick(i, j) });
          cellEls[i].push(c);
          gridEl.appendChild(c);
        }
      }
      root.append(
        el('div', null, p.showSum ? 'Every line must add up to ' : 'Every row, column and diagonal must share the same sum', p.showSum ? el('b', null, String(p.sum)) : '', '.'),
        gridEl, el('div', { class: 'muted' }, 'Numbers left to place (click one, then an empty cell):'), trayEl, sumsEl,
        el('div', { class: 'row' }, checkBtn, giveUp));
      refresh();
    },
  });
})();
