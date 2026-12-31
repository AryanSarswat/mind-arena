/* Trail Recall: a hidden trail across a grid is shown once; walk it again from memory. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { n: 4, len: 6, lives: 3, numbered: true, showMs: 4000, decoys: 0, stepMs: 0 },
    medium: { n: 5, len: 9, lives: 2, numbered: false, showMs: 3500, decoys: 0, stepMs: 0 },
    hard: { n: 6, len: 13, lives: 1, numbered: false, showMs: 0, decoys: 4, stepMs: 380 },
  };

  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

  // Random self-avoiding walk of exactly `len` cells starting on the left edge; retries on dead ends.
  function walk(rng, n, len) {
    for (let tries = 0; tries < 500; tries++) {
      const start = [rng.int(0, n - 1), 0];
      const path = [start];
      const seen = new Set([start.join(',')]);
      while (path.length < len) {
        const [r, c] = path[path.length - 1];
        const opts = DIRS.map(([dr, dc]) => [r + dr, c + dc])
          .filter(([rr, cc]) => rr >= 0 && rr < n && cc >= 0 && cc < n && !seen.has(rr + ',' + cc));
        if (!opts.length) break;
        const nx = rng.pick(opts);
        path.push(nx);
        seen.add(nx.join(','));
      }
      if (path.length === len) {
        // Reject near-straight trails: need at least 2 turns so there is something to chunk.
        let turns = 0;
        for (let i = 2; i < len; i++) {
          const a = [path[i - 1][0] - path[i - 2][0], path[i - 1][1] - path[i - 2][1]];
          const b = [path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]];
          if (a[0] !== b[0] || a[1] !== b[1]) turns++;
        }
        if (turns >= 2) return path;
      }
    }
    throw new Error('trail generation failed');
  }

  MA.register({
    id: 'path-memory-grid',
    title: 'Trail Recall',
    skills: ['memory', 'spatial'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Memory/path rooms (generic)' }],
    summary: 'Watch a trail light up across a grid, then walk it again from memory without a misstep.',
    rules: `<p>A trail of connected cells appears on the grid, always beginning on the left edge at the marked start cell.
      Each cell touches the previous one side to side, and the trail never crosses itself.</p>
      <p>Memorise it, then click the cells in order starting from the start cell. A wrong click costs a life.
      Run out of lives and the attempt is over; finish the trail to win. On easy the cells are numbered, on medium the trail is
      shown for a short time only, and on hard it is revealed one cell at a time while decoy cells flash that are not on the trail.</p>
      <p><b>Technique:</b> do not memorise cells; memorise moves. Break the trail into straight runs and turns
      ("right 3, down 2, left 1") and rehearse that short phrase. On hard, ignore flashes in a different colour.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const path = walk(rng, cfg.n, cfg.len);
      const onPath = new Set(path.map((p) => p.join(',')));
      const free = [];
      for (let r = 0; r < cfg.n; r++) for (let c = 0; c < cfg.n; c++) if (!onPath.has(r + ',' + c)) free.push([r, c]);
      const decoys = rng.sample(free, cfg.decoys);
      return { n: cfg.n, path, decoys, lives: cfg.lives, numbered: cfg.numbered, showMs: cfg.showMs, stepMs: cfg.stepMs };
    },

    validate(p) {
      const seen = new Set();
      for (let i = 0; i < p.path.length; i++) {
        const [r, c] = p.path[i];
        if (r < 0 || c < 0 || r >= p.n || c >= p.n) return 'cell out of bounds';
        const k = r + ',' + c;
        if (seen.has(k)) return 'trail revisits a cell';
        seen.add(k);
        if (i > 0 && Math.abs(r - p.path[i - 1][0]) + Math.abs(c - p.path[i - 1][1]) !== 1) return 'trail not connected';
      }
      if (p.path[0][1] !== 0) return 'start not on left edge';
      for (const [r, c] of p.decoys) {
        if (seen.has(r + ',' + c)) return 'decoy on trail';
        if (r < 0 || c < 0 || r >= p.n || c >= p.n) return 'decoy out of bounds';
      }
      if (new Set(p.decoys.map((d) => d.join(','))).size !== p.decoys.length) return 'duplicate decoys';
      return p.lives >= 1 || 'no lives';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const timers = [];
      const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
      let phase = 'ready', step = 0, lives = p.lives, done = false;
      const cells = {};
      const key = (r, c) => r + ',' + c;
      const idx = {};
      p.path.forEach(([r, c], i) => { idx[key(r, c)] = i; });
      const size = Math.min(64, Math.floor(340 / p.n));

      const paint = (r, c, bg, text) => {
        const b = cells[key(r, c)];
        b.style.background = bg || '';
        b.textContent = text || '';
      };
      const clearAll = () => { for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) paint(r, c, ''); };
      const mark = (r, c, bg, i) => paint(r, c, bg, p.numbered ? String(i + 1) : '');
      const markStart = () => { const [r, c] = p.path[0]; cells[key(r, c)].style.outline = '3px dashed var(--accent)'; };

      const grid = el('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${p.n}, ${size}px)`, gap: '6px', margin: '12px 0' } });
      for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) {
        const b = el('button', {
          class: 'tile',
          style: { width: size + 'px', height: size + 'px', fontSize: '18px', fontWeight: 700, color: '#111' },
          onclick: () => click(r, c),
        });
        cells[key(r, c)] = b;
        grid.append(b);
      }
      markStart();

      const finish = (solved) => {
        done = true;
        phase = 'over';
        p.path.forEach(([r, c], i) => {
          if (!solved || i >= step) paint(r, c, solved ? 'var(--good, #5cc98a)' : 'rgba(242,184,75,.55)', String(i + 1));
        });
        const dirs = [];
        for (let i = 1; i < p.path.length; i++) {
          const d = [p.path[i][0] - p.path[i - 1][0], p.path[i][1] - p.path[i - 1][1]];
          const name = d[0] === 1 ? 'down' : d[0] === -1 ? 'up' : d[1] === 1 ? 'right' : 'left';
          if (dirs.length && dirs[dirs.length - 1][0] === name) dirs[dirs.length - 1][1]++;
          else dirs.push([name, 1]);
        }
        ctx.report({
          solved,
          score: step / p.path.length,
          detail: 'The trail was: start, ' + dirs.map(([d, k]) => d + ' ' + k).join(', ') + '. You reached cell ' + step + ' of ' + p.path.length + '.',
        });
      };

      function click(r, c) {
        if (done || phase !== 'input') return;
        const target = p.path[step];
        if (target[0] === r && target[1] === c) {
          mark(r, c, 'var(--accent)', step);
          step++;
          ctx.setStatus('Cell ' + step + ' of ' + p.path.length + '. Lives: ' + lives);
          if (step === p.path.length) finish(true);
        } else if (idx[key(r, c)] !== undefined && idx[key(r, c)] < step) {
          ctx.setStatus('Already walked. Next cell, please.');
        } else {
          lives--;
          paint(r, c, '#c0504d');
          later(() => { if (!done && !(idx[key(r, c)] < step)) paint(r, c, ''); }, 500);
          if (lives <= 0) finish(false);
          else ctx.setStatus('Wrong cell. Lives left: ' + lives);
        }
      }

      function beginInput() {
        clearAll();
        phase = 'input';
        step = 1;
        mark(p.path[0][0], p.path[0][1], 'var(--accent)', 0);
        ctx.setStatus('Walk the trail. Cell 1 of ' + p.path.length + ' is the start. Lives: ' + lives);
        if (p.path.length === 1) finish(true);
      }

      function show() {
        phase = 'show';
        startBtn.disabled = true;
        ctx.setStatus('Watch closely...');
        if (p.stepMs === 0) {
          p.path.forEach(([r, c], i) => mark(r, c, 'rgba(242,184,75,.8)', i));
          later(beginInput, p.showMs);
        } else {
          // Hard: trail lights one cell at a time; decoys flash in blue between steps.
          const decoyAt = {};
          p.decoys.forEach((d, i) => { decoyAt[Math.floor(((i + 1) * p.path.length) / (p.decoys.length + 1))] = d; });
          let t = 0;
          p.path.forEach(([r, c], i) => {
            later(() => { paint(r, c, 'rgba(242,184,75,.8)'); }, t);
            later(() => { paint(r, c, ''); }, t + p.stepMs * 0.8);
            t += p.stepMs;
            if (decoyAt[i]) {
              const [dr, dc] = decoyAt[i];
              later(() => { paint(dr, dc, '#5b9bd5'); }, t);
              later(() => { paint(dr, dc, ''); }, t + p.stepMs * 0.8);
              t += p.stepMs;
            }
          });
          later(beginInput, t + 200);
        }
      }

      const startBtn = el('button', { class: 'primary', onclick: show }, 'Show trail');
      root.append(
        el('div', { class: 'row' }, 'The trail starts at the dashed cell. Press the button when ready; it is shown once.'),
        grid,
        el('div', { class: 'row' }, startBtn));

      return () => timers.forEach(clearTimeout);
    },
  });
})();
