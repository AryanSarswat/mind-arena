/* Toggle Grid: switch every lamp off; each press flips a pattern of lamps, within a press budget. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { n: 3, patterns: ['plus'], minPar: 2, slack: null },
    medium: { n: 4, patterns: ['plus', 'x'], minPar: 3, slack: 4 },
    hard: { n: 5, patterns: ['plus'], minPar: 5, slack: 2 },
  };

  // Bit mask of lamps flipped by pressing cell i (bit j = row-major cell j).
  function effect(n, pattern, i) {
    const r = Math.floor(i / n), c = i % n;
    const d = pattern === 'x' ? [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]] : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    let m = 0;
    for (const [dr, dc] of d) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) m |= 1 << (rr * n + cc);
    }
    return m;
  }
  const bits = (x) => { let k = 0; while (x) { x &= x - 1; k++; } return k; };

  // Minimum presses: Gaussian elimination over GF(2), then enumerate the null space.
  function solveMin(n, pattern, board) {
    const N = n * n;
    const cols = Array.from({ length: N }, (_, i) => effect(n, pattern, i));
    // rows[j]: equation for lamp j: sum over i of press_i * [cols[i] has bit j] = board bit j
    const rows = [];
    for (let j = 0; j < N; j++) {
      let m = 0;
      for (let i = 0; i < N; i++) if (cols[i] >> j & 1) m |= 1 << i;
      rows.push({ m, b: board >> j & 1 });
    }
    const pivotOf = [];
    let rank = 0;
    for (let c = 0; c < N && rank < N; c++) {
      let p = -1;
      for (let r = rank; r < N; r++) if (rows[r].m >> c & 1) { p = r; break; }
      if (p < 0) continue;
      [rows[rank], rows[p]] = [rows[p], rows[rank]];
      for (let r = 0; r < N; r++) if (r !== rank && rows[r].m >> c & 1) { rows[r].m ^= rows[rank].m; rows[r].b ^= rows[rank].b; }
      pivotOf[rank] = c;
      rank++;
    }
    for (let r = rank; r < N; r++) if (rows[r].b) return null; // inconsistent
    const isPivot = new Set(pivotOf);
    const free = [];
    for (let c = 0; c < N; c++) if (!isPivot.has(c)) free.push(c);
    let best = null;
    for (let f = 0; f < 1 << free.length; f++) {
      let sol = 0;
      free.forEach((c, k) => { if (f >> k & 1) sol |= 1 << c; });
      for (let r = 0; r < rank; r++) {
        let v = rows[r].b;
        for (const c of free) if ((sol >> c & 1) && (rows[r].m >> c & 1)) v ^= 1;
        if (v) sol |= 1 << pivotOf[r];
      }
      if (best === null || bits(sol) < bits(best)) best = sol;
    }
    return best;
  }

  function applyPresses(n, pattern, board, presses) {
    for (const i of presses) board ^= effect(n, pattern, i);
    return board;
  }

  // Independent minimum: exhaustive for tiny boards, light-chasing for the plus pattern.
  function bruteMin(n, pattern, board) {
    const N = n * n;
    if (pattern === 'x') {
      let best = Infinity;
      for (let s = 0; s < 1 << N; s++) {
        let b = board, k = 0;
        for (let i = 0; i < N; i++) if (s >> i & 1) { b ^= effect(n, pattern, i); k++; }
        if (b === 0 && k < best) best = k;
      }
      return best;
    }
    let best = Infinity;
    for (let first = 0; first < 1 << n; first++) {
      let b = board, k = 0;
      for (let c = 0; c < n; c++) if (first >> c & 1) { b ^= effect(n, pattern, c); k++; }
      for (let r = 1; r < n; r++) {
        for (let c = 0; c < n; c++) if (b >> ((r - 1) * n + c) & 1) { b ^= effect(n, pattern, r * n + c); k++; }
      }
      if (b === 0 && k < best) best = k;
    }
    return best;
  }

  MA.register({
    id: 'toggle-grid',
    title: 'Toggle Grid',
    skills: ['deduction', 'spatial'],
    inspiredBy: [{ show: 'The Genius', game: 'Lamp-toggle grid puzzles (generic)' }],
    summary: 'Pressing a cell flips its neighbours too. Switch every lamp off within a limited number of presses.',
    rules: `<p>A grid of lamps is partly lit. Pressing a cell flips that lamp <b>and</b> the lamps in a fixed pattern around it:
      the four orthogonal neighbours (<i>plus</i>), or on some boards the four diagonal neighbours (<i>cross</i>).</p>
      <p>Turn <b>all lamps off</b>. On <i>medium</i> and <i>hard</i> you only have a limited number of presses (shown above the grid),
      and the minimum possible is hidden: use Undo to take back a press. Giving up shows an optimal solution.</p>
      <p><b>Technique:</b> pressing a cell twice cancels out, and the order of presses never matters, so each cell is pressed
      either 0 or 1 times. Work row by row: once the top row is decided, a lit lamp in a row can only be fixed by pressing the
      cell directly below it, so everything below is forced. Try the few possible top rows.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level], n = cfg.n, N = n * n;
      for (let attempt = 0; attempt < 500; attempt++) {
        const pattern = rng.pick(cfg.patterns);
        const k = rng.int(Math.max(cfg.minPar, 3), Math.min(N - 2, cfg.minPar + 4));
        const presses = rng.sample(Array.from({ length: N }, (_, i) => i), k);
        const board = applyPresses(n, pattern, 0, presses);
        if (bits(board) < 2) continue;
        const sol = solveMin(n, pattern, board);
        if (sol === null) continue;
        const par = bits(sol);
        if (par < cfg.minPar) continue;
        const solution = [];
        for (let i = 0; i < N; i++) if (sol >> i & 1) solution.push(i);
        return { n, pattern, board, par, solution, limit: cfg.slack == null ? null : par + cfg.slack };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      const N = p.n * p.n;
      if (!(p.board > 0 && p.board < 2 ** N)) return 'bad board';
      if (applyPresses(p.n, p.pattern, p.board, p.solution) !== 0) return 'solution does not clear the board';
      if (new Set(p.solution).size !== p.solution.length) return 'duplicate presses';
      if (p.solution.length !== p.par) return 'par mismatch';
      const m = bruteMin(p.n, p.pattern, p.board);
      if (m !== p.par) return 'par is ' + p.par + ' but minimum is ' + m;
      if (p.limit != null && p.limit < p.par) return 'limit below par';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const n = p.n, N = n * n;
      let board = p.board, history = [], done = false;
      const cells = [];
      const grid = el('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${n}, 64px)`, gap: '8px', margin: '12px 0' } });
      for (let i = 0; i < N; i++) {
        const b = el('div', { class: 'tile', style: { width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' }, onclick: () => press(i) });
        cells.push(b);
        grid.appendChild(b);
      }
      const info = el('div', { class: 'row', style: { fontWeight: 600 } });
      const hint = el('div', { class: 'muted' }, 'Pattern: ' + (p.pattern === 'x' ? 'the four diagonal neighbours' : 'the four orthogonal neighbours') + ' flip with the pressed lamp.');
      const undoBtn = el('button', { onclick: undo }, 'Undo');
      const resetBtn = el('button', { onclick: () => { if (!done) { board = p.board; history = []; paint(); } } }, 'Reset');
      const giveUp = el('button', { onclick: () => finish(false) }, 'Give up');
      root.append(info, hint, grid, el('div', { class: 'row' }, undoBtn, resetBtn, giveUp));
      paint();

      function paint() {
        info.textContent = 'Presses: ' + history.length + (p.limit != null ? ' / ' + p.limit : '') + ' · lamps lit: ' + bits(board);
        cells.forEach((c, i) => {
          const on = board >> i & 1;
          c.style.background = on ? 'var(--accent)' : '';
          c.style.color = '#111';
          c.textContent = history.includes(i) ? '•' : '';
        });
      }
      function press(i) {
        if (done) return;
        history.push(i);
        board ^= effect(n, p.pattern, i);
        paint();
        if (board === 0) finish(true);
        else if (p.limit != null && history.length >= p.limit) finish(false, true);
      }
      function undo() {
        if (done || !history.length) return;
        const i = history.pop();
        board ^= effect(n, p.pattern, i);
        paint();
      }
      function finish(won, outOfPresses) {
        if (done) return;
        done = true;
        const cellName = (i) => '(' + (Math.floor(i / n) + 1) + ',' + (i % n + 1) + ')';
        const sol = p.solution.map(cellName).join(' ');
        const used = history.length;
        let score = 0;
        if (won) score = Math.max(1, 10 - 2 * (used - p.par));
        const detail = won
          ? (used <= p.par ? 'Optimal: ' + used + ' presses.' : 'Solved in ' + used + ' presses; the minimum is ' + p.par + '.') + ' One optimal solution (row,col): ' + sol + '.'
          : (outOfPresses ? 'Out of presses. ' : '') + 'Minimum is ' + p.par + ' presses. One optimal solution (row,col): ' + sol + '.';
        if (!won) p.solution.forEach((i) => { cells[i].textContent = '★'; });
        ctx.report({ solved: won, score, detail });
      }
    },
  });
})();
