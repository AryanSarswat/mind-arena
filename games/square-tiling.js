/* Square Tiling: rotate/flip polyomino pieces to exactly fill a square board. */
(function () {
  const MA = window.MindArena;
  const CFG = { easy: { k: 4, lo: 3, hi: 4 }, medium: { k: 5, lo: 3, hi: 5 }, hard: { k: 6, lo: 4, hi: 6 } };
  const PALETTE = ['#e5604d', '#f2c94c', '#4a8fe7', '#4cc38a', '#b46ee8', '#ef8fc2', '#f39a4a', '#5fd0d0', '#a3c45a', '#c98d6b', '#8f9cf5', '#e07db0'];

  const norm = (cells) => {
    const mr = Math.min(...cells.map((c) => c[0])), mc = Math.min(...cells.map((c) => c[1]));
    return cells.map(([r, c]) => [r - mr, c - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  const rotate = (cells) => norm(cells.map(([r, c]) => [c, -r]));
  const flip = (cells) => norm(cells.map(([r, c]) => [r, -c]));

  function partition(rng, k, lo, hi) {
    const owner = Array.from({ length: k }, () => Array(k).fill(-1));
    const nb = (r, c) => [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < k && b < k);
    const pieces = [];
    for (;;) {
      const free = [];
      for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) if (owner[r][c] < 0) free.push([r, c]);
      if (!free.length) break;
      // start from the most constrained free cell to avoid stranding single cells
      const deg = (x) => nb(x[0], x[1]).filter(([a, b]) => owner[a][b] < 0).length;
      const minDeg = Math.min(...free.map(deg));
      const start = rng.pick(free.filter((x) => deg(x) === minDeg));
      const id = pieces.length, size = rng.int(lo, hi), cells = [start];
      owner[start[0]][start[1]] = id;
      while (cells.length < size) {
        const frontier = [];
        for (const [r, c] of cells) for (const [a, b] of nb(r, c)) if (owner[a][b] < 0) frontier.push([a, b]);
        if (!frontier.length) break;
        const [a, b] = rng.pick(frontier);
        owner[a][b] = id; cells.push([a, b]);
      }
      pieces.push(cells);
    }
    // merge undersized pieces into a neighbour
    for (let id = 0; id < pieces.length; id++) {
      const cells = pieces[id];
      if (!cells.length || cells.length >= lo) continue;
      const neigh = new Set();
      for (const [r, c] of cells) for (const [a, b] of nb(r, c)) if (owner[a][b] !== id) neigh.add(owner[a][b]);
      const target = [...neigh].sort((x, y) => pieces[x].length - pieces[y].length)[0];
      for (const [r, c] of cells) { owner[r][c] = target; pieces[target].push([r, c]); }
      pieces[id] = [];
    }
    return pieces.filter((p) => p.length);
  }

  MA.register({
    id: 'square-tiling',
    title: 'Square Tiling',
    skills: ['spatial'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Laying Grass (S1: place polyomino tiles to build the largest square)' }],
    summary: 'Rotate and flip polyomino pieces so they exactly fill a square board.',
    rules: `<p>Select a piece from the tray, orient it with <span class="kbd">R</span> (rotate) and <span class="kbd">F</span> (flip) or the buttons,
      then click a board cell to drop it (the clicked cell is the piece's top-left corner of its bounding box). Click a placed piece to pick it back up.</p>
      <p>Fill every cell. Any complete tiling counts, not only the one the generator started from.</p>
      <p><b>Technique:</b> fill corners and edges first, using the most awkward pieces (long bars, S/Z shapes) while there is still room.
      Watch for isolated pockets whose size no remaining piece can fill.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const { k, lo, hi } = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const parts = partition(rng, k, lo, hi);
        if (parts.some((p) => p.length > hi + 2)) continue;
        const pieces = rng.shuffle(parts).map((cells) => {
          let s = norm(cells);
          const turns = rng.int(0, 3);
          for (let t = 0; t < turns; t++) s = rotate(s);
          if (rng.chance(0.5)) s = flip(s);
          return s;
        });
        return { k, pieces };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      const total = p.pieces.reduce((a, s) => a + s.length, 0);
      if (total !== p.k * p.k) return 'pieces cover ' + total + ' cells, need ' + p.k * p.k;
      for (const s of p.pieces) {
        // connectivity
        const key = (c) => c.join(',');
        const set = new Set(s.map(key)), seen = new Set([key(s[0])]), stack = [s[0]];
        while (stack.length) {
          const [r, c] = stack.pop();
          for (const n of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) if (set.has(key(n)) && !seen.has(key(n))) { seen.add(key(n)); stack.push(n); }
        }
        if (seen.size !== s.length) return 'disconnected piece';
      }
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const k = p.k, CS = Math.min(56, Math.floor(320 / k));
      const shapes = p.pieces.map((s) => s.map((c) => c.slice()));
      const placed = Array(shapes.length).fill(null); // [r, c]
      const grid = Array.from({ length: k }, () => Array(k).fill(-1));
      let sel = 0, hover = null, done = false;

      const board = el('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${k}, ${CS}px)`, gap: '2px', background: 'var(--well)', padding: '4px', borderRadius: '8px', width: 'max-content' } });
      const cellEls = [];
      for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) {
        const d = el('div', { style: { width: CS + 'px', height: CS + 'px', background: 'var(--cell)', borderRadius: '4px', cursor: 'pointer' } });
        ctx.util.pressable(d, 'Row ' + (r + 1) + ', column ' + (c + 1));
        d.addEventListener('focus', () => { hover = [r, c]; paint(); });
        d.addEventListener('blur', () => { hover = null; paint(); });
        d.addEventListener('mouseenter', () => { hover = [r, c]; paint(); });
        d.addEventListener('mouseleave', () => { hover = null; paint(); });
        d.addEventListener('click', () => clickCell(r, c));
        board.appendChild(d); cellEls.push(d);
      }
      const tray = el('div', { class: 'row', style: { alignItems: 'flex-start', maxWidth: '420px' } });
      const onKey = (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'r' || e.key === 'R') doRotate();
        if (e.key === 'f' || e.key === 'F') doFlip();
      };
      document.addEventListener('keydown', onKey);
      root.append(el('div', { class: 'row', style: { alignItems: 'flex-start', gap: '24px' } }, board,
        el('div', null,
          el('div', { class: 'row', style: { marginBottom: '8px' } },
            el('button', { onclick: doRotate }, 'Rotate (R)'), el('button', { onclick: doFlip }, 'Flip (F)'),
            el('button', { class: 'ghost', onclick: reset }, 'Reset')),
          el('div', { class: 'muted' }, 'Pieces (click to select)'), tray)));
      paint();

      function fits(i, r0, c0) {
        return shapes[i].every(([r, c]) => { const R = r0 + r, C = c0 + c; return R >= 0 && C >= 0 && R < k && C < k && grid[R][C] < 0; });
      }
      function doRotate() { if (sel != null && !placed[sel]) { shapes[sel] = rotate(shapes[sel]); paint(); } }
      function doFlip() { if (sel != null && !placed[sel]) { shapes[sel] = flip(shapes[sel]); paint(); } }
      function reset() { if (done) return; for (let r = 0; r < k; r++) grid[r].fill(-1); placed.fill(null); sel = 0; paint(); }
      function clickCell(r, c) {
        if (done) return;
        if (grid[r][c] >= 0) { // pick up
          const id = grid[r][c];
          for (let R = 0; R < k; R++) for (let C = 0; C < k; C++) if (grid[R][C] === id) grid[R][C] = -1;
          placed[id] = null; sel = id; paint(); return;
        }
        if (sel == null || placed[sel]) return;
        if (!fits(sel, r, c)) { ctx.setStatus("That piece doesn't fit there."); return; }
        ctx.setStatus('');
        for (const [dr, dc] of shapes[sel]) grid[r + dr][c + dc] = sel;
        placed[sel] = [r, c];
        const next = placed.findIndex((x) => !x);
        sel = next < 0 ? null : next;
        paint();
        if (placed.every(Boolean)) { done = true; ctx.report({ solved: true, detail: 'Board filled.' }); }
      }
      function paint() {
        for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) {
          const id = grid[r][c];
          cellEls[r * k + c].style.background = id >= 0 ? PALETTE[id % PALETTE.length] : 'var(--cell)';
          cellEls[r * k + c].style.outline = '';
        }
        if (hover && sel != null && !placed[sel] && !done) {
          const ok = fits(sel, hover[0], hover[1]);
          for (const [dr, dc] of shapes[sel]) {
            const R = hover[0] + dr, C = hover[1] + dc;
            if (R < k && C < k && R >= 0 && C >= 0) cellEls[R * k + C].style.outline = '2px solid ' + (ok ? 'var(--accent)' : 'var(--bad)');
          }
        }
        tray.innerHTML = '';
        shapes.forEach((s, i) => {
          if (placed[i]) return;
          const h = Math.max(...s.map((x) => x[0])) + 1, w = Math.max(...s.map((x) => x[1])) + 1, m = 16;
          const g = el('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${w}, ${m}px)`, gridTemplateRows: `repeat(${h}, ${m}px)`, gap: '1px' } });
          const set = new Set(s.map((x) => x.join(',')));
          for (let r = 0; r < h; r++) for (let c = 0; c < w; c++)
            g.appendChild(el('div', { style: { width: m + 'px', height: m + 'px', borderRadius: '2px', background: set.has(r + ',' + c) ? PALETTE[i % PALETTE.length] : 'transparent' } }));
          tray.appendChild(el('div', { class: 'tile' + (sel === i ? ' sel' : ''), style: { padding: '6px' }, 'aria-label': 'Piece ' + (i + 1) + ' of ' + s.length + ' squares', 'aria-pressed': String(sel === i), 'data-piece': i, onclick: () => { sel = i; paint(); const t = tray.querySelector('[data-piece="' + i + '"]'); if (t) t.focus(); } }, g));
        });
      }
      return () => document.removeEventListener('keydown', onKey);
    },
  });
})();
