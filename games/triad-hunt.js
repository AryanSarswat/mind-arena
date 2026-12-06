/* Triad Hunt: find every trio of tiles where each attribute is all-same or all-different. */
(function () {
  const MA = window.MindArena;
  const SHAPES = ['circle', 'triangle', 'square'];
  const COLORS = ['#e5604d', '#f2c94c', '#4a8fe7'];
  const COLOR_NAMES = ['red', 'yellow', 'blue'];
  const BGS = ['#f4f4f4', '#8a8f9c', '#1b1d22'];
  const BG_NAMES = ['white', 'gray', 'black'];

  function isTriad(a, b, c) {
    return a.every((_, k) => (a[k] + b[k] + c[k]) % 3 === 0); // all same or all different <=> sum % 3 == 0
  }
  function findTriads(tiles) {
    const out = [];
    for (let i = 0; i < tiles.length; i++)
      for (let j = i + 1; j < tiles.length; j++)
        for (let k = j + 1; k < tiles.length; k++)
          if (isTriad(tiles[i], tiles[j], tiles[k])) out.push([i, j, k]);
    return out;
  }
  const CONFIG = {
    easy: { n: 9, attrs: 3, showCount: true },
    medium: { n: 9, attrs: 3, showCount: false },
    hard: { n: 12, attrs: 4, showCount: false },
  };

  function tileSvg(t, size) {
    const { svg } = MA.util;
    const [shape, color, bg, count] = [t[0], t[1], t[2], t.length > 3 ? t[3] : 0];
    const n = count + 1;
    const g = svg('svg', { viewBox: '0 0 100 100', width: size, height: size, style: 'width:100%;height:auto;max-width:' + size + 'px;display:block' });
    g.appendChild(svg('rect', { x: 2, y: 2, width: 96, height: 96, rx: 10, fill: BGS[bg] }));
    const r = n === 1 ? 26 : n === 2 ? 18 : 14;
    const xs = n === 1 ? [50] : n === 2 ? [30, 70] : [22, 50, 78];
    for (const cx of xs) {
      const cy = 50;
      const stroke = bg === 0 ? '#999' : '#222';
      if (SHAPES[shape] === 'circle') g.appendChild(svg('circle', { cx, cy, r, fill: COLORS[color], stroke, 'stroke-width': 2 }));
      else if (SHAPES[shape] === 'square') g.appendChild(svg('rect', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, fill: COLORS[color], stroke, 'stroke-width': 2 }));
      else g.appendChild(svg('polygon', { points: `${cx},${cy - r * 1.1} ${cx - r},${cy + r * 0.8} ${cx + r},${cy + r * 0.8}`, fill: COLORS[color], stroke, 'stroke-width': 2 }));
    }
    return g;
  }

  MA.register({
    id: 'triad-hunt',
    title: 'Triad Hunt',
    skills: ['pattern-recognition'],
    inspiredBy: [
      { show: 'The Genius', game: 'Combination / "Hap & Gyul" (S1 final, death match)' },
      { show: "The Devil's Plan", game: 'set-finding style matches' },
    ],
    summary: 'Find every trio of tiles where each attribute is all the same or all different, then call "none left".',
    rules: `<p>Each tile has a <b>shape</b> (circle, triangle, square), a <b>shape colour</b> (red, yellow, blue) and a
      <b>background</b> (white, gray, black). On <i>hard</i> it also has a <b>count</b> (1, 2 or 3 shapes).</p>
      <p>A <b>triad</b> is three tiles where, for <i>every</i> attribute, the three values are either all the same or all different.</p>
      <p>Click three tiles to claim a triad (+1, or -1 if wrong or already found). When you believe no unclaimed triads remain,
      press <b>None left!</b>: +3 if right, -1 if wrong.</p>
      <p><b>Technique:</b> any two tiles determine exactly one third tile that completes them. Pick a pair, picture the
      completing tile, and scan for it. Work systematically: tile 1 with 2..n, then tile 2 with 3..n.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CONFIG[level];
      for (let attempt = 0; attempt < 500; attempt++) {
        const all = [];
        const dims = cfg.attrs;
        const total = Math.pow(3, dims);
        for (let i = 0; i < total; i++) {
          const t = []; let x = i;
          for (let d = 0; d < dims; d++) { t.push(x % 3); x = Math.floor(x / 3); }
          all.push(t);
        }
        const tiles = rng.sample(all, cfg.n);
        const triads = findTriads(tiles);
        const max = level === 'hard' ? 5 : 6;
        if (triads.length >= 1 && triads.length <= max) return { tiles, triads, showCount: cfg.showCount };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      const keys = new Set(p.tiles.map((t) => t.join('')));
      if (keys.size !== p.tiles.length) return 'duplicate tiles';
      const t = findTriads(p.tiles);
      if (t.length !== p.triads.length || t.length < 1) return 'triad list mismatch';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const found = new Set();
      let selected = [];
      let score = 0;
      const key = (arr) => arr.slice().sort((a, b) => a - b).join(',');
      const answer = new Set(p.triads.map(key));
      const cols = p.tiles.length === 12 ? 4 : 3;
      const grid = el('div', { class: 'grid', style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 96px))`, width: '100%', maxWidth: (cols * 104) + 'px' } });
      const tileEls = p.tiles.map((t, i) => {
        const d = el('div', { class: 'tile', style: { width: '100%', aspectRatio: '1', padding: '4px', display: 'grid', placeItems: 'center' }, onclick: () => toggle(i),
          title: SHAPES[t[0]] + ', ' + COLOR_NAMES[t[1]] + ', ' + BG_NAMES[t[2]] + (t.length > 3 ? ', x' + (t[3] + 1) : '') },
        el('span', { class: 'idx' }, String(i + 1)), tileSvg(t, 84));
        d.setAttribute('aria-label', 'Tile ' + (i + 1) + ': ' + d.title);
        grid.appendChild(d);
        return d;
      });
      const foundBox = el('div', { class: 'log', style: { minWidth: '200px' } });
      const scoreEl = el('div');
      const noneBtn = el('button', { class: 'primary', onclick: callNone }, 'None left!');
      const giveUp = el('button', { class: 'ghost', onclick: reveal }, 'Reveal');
      root.append(el('div', { class: 'row', style: { alignItems: 'flex-start', gap: '24px' } },
        grid, el('div', null, scoreEl, el('div', { class: 'row', style: { margin: '8px 0' } }, noneBtn, giveUp), el('div', { class: 'muted' }, 'Claimed triads'), foundBox)));
      update();

      function update() {
        scoreEl.innerHTML = '<b>Score ' + score + '</b>' + (p.showCount ? ' · ' + (p.triads.length - found.size) + ' triads left' : '');
        tileEls.forEach((d, i) => { d.classList.toggle('sel', selected.includes(i)); d.setAttribute('aria-pressed', String(selected.includes(i))); });
      }
      function log(text, cls) { foundBox.prepend(el('div', { class: cls }, text)); }
      function toggle(i) {
        if (done) return;
        selected = selected.includes(i) ? selected.filter((x) => x !== i) : selected.concat(i);
        if (selected.length === 3) {
          const k = key(selected);
          const label = selected.map((x) => x + 1).sort((a, b) => a - b).join('-');
          if (found.has(k)) { score--; log(label + ' already claimed (-1)', 'bad'); }
          else if (answer.has(k)) { found.add(k); score++; log(label + ' ✓ (+1)', 'good'); }
          else { score--; log(label + ' ✗ not a triad (-1)', 'bad'); }
          selected = [];
        }
        update();
      }
      let done = false;
      function callNone() {
        if (done) return;
        if (found.size === answer.size) {
          score += 3; done = true; update();
          ctx.report({ solved: true, score, detail: 'All ' + answer.size + ' triads found.' });
        } else {
          score--; log('"None left" was wrong (-1). Keep looking.', 'bad'); update();
        }
      }
      function reveal() {
        if (done) return;
        done = true;
        const missing = p.triads.filter((t) => !found.has(key(t))).map((t) => t.map((x) => x + 1).join('-'));
        ctx.report({ solved: false, score, detail: 'Missed: ' + (missing.join(', ') || 'none') + '.' });
      }
    },
  });
})();
