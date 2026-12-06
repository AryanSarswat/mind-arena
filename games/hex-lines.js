/* Hex Lines: on a 19-cell hexagon, find every straight run of 3 adjacent cells that sums to the target (optionally from memory). */
(function () {
  const MA = window.MindArena;
  const CELLS = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) CELLS.push([q, r]);
  const idx = new Map(CELLS.map((c, i) => [c.join(','), i]));
  const DIRS = [[1, 0], [0, 1], [1, -1]];
  const LINES = [];
  CELLS.forEach(([q, r], i) => {
    for (const [dq, dr] of DIRS) {
      const b = idx.get((q + dq) + ',' + (r + dr)), c = idx.get((q + 2 * dq) + ',' + (r + 2 * dr));
      if (b != null && c != null) LINES.push([i, b, c]);
    }
  });
  const lineKey = (a) => a.slice().sort((x, y) => x - y).join(',');
  const LINE_KEYS = new Set(LINES.map(lineKey));

  const CFG = {
    easy: { max: 9, hideAfter: 0, show: true },
    medium: { max: 9, hideAfter: 45, show: false },
    hard: { max: 15, hideAfter: 25, show: false },
  };

  MA.register({
    id: 'hex-lines',
    title: 'Hex Lines',
    skills: ['mental-math', 'memory', 'spatial'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Hexagon (S1 final): 19 numbered cells, find 3 in a line summing to a target' }],
    summary: 'Find every straight line of three adjacent hexes that adds up to the target. Harder levels hide the numbers.',
    rules: `<p>The board has 19 hexagons, each with a number. A <b>line</b> is 3 adjacent hexes in a straight row (in any of the
      3 directions). Find every line whose numbers sum to the <b>target</b>.</p>
      <p>On <i>medium</i> and <i>hard</i> the numbers are shown only for a limited time, then hidden: you must find the lines from memory.</p>
      <p>Click 3 hexes to claim a line (+1 if right, −1 if it is a line with the wrong sum). Press <b>Done</b> when you think you have them all.</p>
      <p><b>Technique:</b> memorise in chunks (each row as a short "phone number"). Scan direction by direction, and use the middle
      cell: target − middle tells you what the two ends must add to.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 500; attempt++) {
        const values = CELLS.map(() => rng.int(1, cfg.max));
        const sums = {};
        LINES.forEach((l) => { const s = values[l[0]] + values[l[1]] + values[l[2]]; (sums[s] = sums[s] || []).push(l); });
        const options = Object.keys(sums).filter((s) => sums[s].length >= 2 && sums[s].length <= 5);
        if (options.length) {
          const target = +rng.pick(options);
          return { values, target, answers: sums[target].map(lineKey), hideAfter: cfg.hideAfter, showCount: cfg.show };
        }
      }
      throw new Error('could not generate');
    },

    validate(p) {
      if (p.values.length !== 19) return 'bad board';
      const actual = LINES.filter((l) => p.values[l[0]] + p.values[l[1]] + p.values[l[2]] === p.target).map(lineKey).sort();
      if (actual.join('|') !== p.answers.slice().sort().join('|')) return 'answer mismatch';
      return actual.length >= 1 || 'no answers';
    },

    render(root, p, ctx) {
      const { el, svg } = { el: ctx.el, svg: ctx.util.svg };
      const size = 34, W = 360, H = 330;
      let hidden = false, selected = [], score = 0, done = false;
      const found = new Set();
      const answers = new Set(p.answers);
      const board = svg('svg', { viewBox: `${-W / 2} ${-H / 2} ${W} ${H}`, width: W, height: H, style: 'max-width:100%' });
      const cells = CELLS.map(([q, r], i) => {
        const x = size * Math.sqrt(3) * (q + r / 2), y = size * 1.5 * r;
        const pts = [];
        for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); pts.push((x + (size - 2) * Math.cos(a)).toFixed(1) + ',' + (y + (size - 2) * Math.sin(a)).toFixed(1)); }
        const poly = svg('polygon', { points: pts.join(' '), 'stroke-width': 2, style: 'cursor:pointer;fill:var(--cell);stroke:var(--line)' });
        const txt = svg('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, style: 'pointer-events:none;fill:var(--text)' });
        txt.textContent = p.values[i];
        const g = svg('g', { onclick: () => pick(i), 'aria-label': 'Cell ' + (i + 1) }, poly, txt);
        board.appendChild(g);
        return { poly, txt };
      });
      const info = el('div');
      const logBox = el('div', { class: 'log', style: { minWidth: '220px' } });
      const timerEl = el('div', { class: 'muted' });
      root.append(el('div', { class: 'row', style: { alignItems: 'flex-start', gap: '24px' } }, board,
        el('div', null,
          el('div', { class: 'muted' }, 'Target'),
          el('div', { style: { fontSize: '40px', fontWeight: 800, color: 'var(--accent)' } }, String(p.target)),
          info, timerEl,
          el('div', { class: 'row', style: { margin: '8px 0' } }, el('button', { class: 'primary', onclick: finish }, 'Done')),
          logBox)));
      let timer = null;
      if (p.hideAfter) {
        let left = p.hideAfter;
        timerEl.textContent = 'Numbers hide in ' + left + 's (claiming lines is allowed now too)';
        timer = setInterval(() => {
          left--;
          if (left <= 0) { clearInterval(timer); timer = null; hidden = true; timerEl.textContent = 'Numbers hidden: work from memory.'; paint(); }
          else timerEl.textContent = 'Numbers hide in ' + left + 's';
        }, 1000);
      }
      paint();

      function paint() {
        info.innerHTML = '<b>Score ' + score + '</b> · found ' + found.size + (p.showCount ? ' of ' + answers.size : '');
        cells.forEach((c, i) => {
          const inFound = [...found].some((k) => k.split(',').includes(String(i)));
          const inMissed = done && [...answers].some((k) => !found.has(k) && k.split(',').includes(String(i)));
          c.poly.style.fill = selected.includes(i) ? 'var(--sel-fill)' : inFound ? 'var(--good-fill)' : inMissed ? 'var(--bad-fill)' : 'var(--cell)';
          c.poly.style.stroke = selected.includes(i) ? 'var(--accent)' : 'var(--line)';
          c.txt.textContent = hidden && !done ? '?' : p.values[i];
        });
      }
      function log(t, cls) { logBox.prepend(el('div', { class: cls }, t)); }
      function pick(i) {
        if (done) return;
        selected = selected.includes(i) ? selected.filter((x) => x !== i) : selected.concat(i);
        if (selected.length === 3) {
          const k = lineKey(selected);
          if (!LINE_KEYS.has(k)) log('Not a straight line of 3 adjacent cells.', 'muted');
          else if (found.has(k)) log('Already claimed.', 'muted');
          else if (answers.has(k)) { found.add(k); score++; log('✓ line found (+1)', 'good'); }
          else {
            score--;
            const s = selected.reduce((a, j) => a + p.values[j], 0);
            log('✗ that line sums to ' + (hidden ? '?' : s) + ' (−1)', 'bad');
          }
          selected = [];
        }
        paint();
      }
      function finish() {
        if (done) return;
        done = true;
        if (timer) clearInterval(timer);
        const missed = answers.size - found.size;
        paint();
        ctx.report({ solved: missed === 0, score, detail: missed ? missed + ' line(s) missed: their hexes are shaded red.' : 'All ' + answers.size + ' lines found.' });
      }
      return () => { if (timer) clearInterval(timer); };
    },
  });
})();
