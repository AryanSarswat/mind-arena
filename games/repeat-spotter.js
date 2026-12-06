/* Repeat Spotter: a stream of symbols flashes by; flag each one you've already seen. */
(function () {
  const MA = window.MindArena;
  const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hex'];
  const COLORS = ['#e5604d', '#f2c94c', '#4a8fe7', '#4cc38a', '#b46ee8', '#eeeeee'];
  const MARKS = ['none', 'dot', 'bar', 'ring'];
  const CFG = {
    easy: { len: 20, ms: 1700, maxLag: 5, lure: 0 },
    medium: { len: 30, ms: 1300, maxLag: 9, lure: 0.15 },
    hard: { len: 40, ms: 950, maxLag: 14, lure: 0.3 },
  };

  function glyph(item, size) {
    const { svg } = MA.util;
    const [s, c, m] = item;
    const g = svg('svg', { viewBox: '-50 -50 100 100', width: size, height: size });
    const fill = COLORS[c], st = { fill, stroke: '#111', 'stroke-width': 3 };
    const poly = (pts) => svg('polygon', Object.assign({ points: pts.map((p) => p.join(',')).join(' ') }, st));
    const reg = (n, r, off) => Array.from({ length: n }, (_, i) => { const a = off + (2 * Math.PI * i) / n; return [r * Math.cos(a), r * Math.sin(a)]; });
    if (SHAPES[s] === 'circle') g.appendChild(svg('circle', Object.assign({ r: 38 }, st)));
    else if (SHAPES[s] === 'square') g.appendChild(svg('rect', Object.assign({ x: -34, y: -34, width: 68, height: 68 }, st)));
    else if (SHAPES[s] === 'triangle') g.appendChild(poly(reg(3, 42, -Math.PI / 2)));
    else if (SHAPES[s] === 'diamond') g.appendChild(poly(reg(4, 42, 0)));
    else if (SHAPES[s] === 'hex') g.appendChild(poly(reg(6, 40, 0)));
    else g.appendChild(poly(reg(10, 42, -Math.PI / 2).map((p, i) => (i % 2 ? [p[0] * 0.45, p[1] * 0.45] : p))));
    const ink = c === 5 ? '#333' : '#111';
    if (MARKS[m] === 'dot') g.appendChild(svg('circle', { r: 8, fill: ink }));
    if (MARKS[m] === 'bar') g.appendChild(svg('rect', { x: -18, y: -4, width: 36, height: 8, fill: ink }));
    if (MARKS[m] === 'ring') g.appendChild(svg('circle', { r: 12, fill: 'none', stroke: ink, 'stroke-width': 4 }));
    return g;
  }

  MA.register({
    id: 'repeat-spotter',
    title: 'Repeat Spotter',
    skills: ['memory', 'pattern-recognition'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Montage (S1 prize match: buzz when a face repeats)' }],
    summary: 'Symbols flash one at a time. Hit "Seen it" whenever the current symbol appeared earlier in the stream.',
    rules: `<p>Press <b>Start</b>. Symbols appear one at a time. If the symbol on screen has <b>already appeared</b> in this round,
      press <b>Seen it</b> (or <span class="kbd">Space</span>) before the next one appears.</p>
      <p>Symbols combine a shape, a colour and an inner mark. On harder levels there are <b>lures</b>: near-copies that differ in one feature.</p>
      <p>Score = hits − false alarms. You pass by catching at least 80% of repeats with at most 2 false alarms.</p>
      <p><b>Technique:</b> label each symbol in words as it appears ("red star dot") so you're comparing short verbal codes, not images.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const seq = [], key = (x) => x.join(',');
      const seen = new Set();
      const fresh = () => {
        for (;;) {
          const it = [rng.int(0, 5), rng.int(0, 5), rng.int(0, 3)];
          if (!seen.has(key(it))) return it;
        }
      };
      for (let i = 0; i < cfg.len; i++) {
        let item;
        if (i >= 2 && rng.chance(0.3)) {
          const lag = rng.int(2, Math.min(cfg.maxLag, i));
          item = seq[i - lag].slice();
        } else if (i >= 2 && rng.chance(cfg.lure)) {
          // lure: copy an earlier item but change one feature to an unseen combination
          let tries = 0;
          do {
            item = rng.pick(seq).slice();
            const f = rng.int(0, 2);
            item[f] = (item[f] + rng.int(1, f === 2 ? 3 : 5)) % (f === 2 ? 4 : 6);
          } while (seen.has(key(item)) && ++tries < 20);
          if (seen.has(key(item))) item = fresh();
        } else item = fresh();
        seq.push(item);
        seen.add(key(item));
      }
      const repeats = [];
      const s2 = new Set();
      seq.forEach((it, i) => { repeats.push(s2.has(key(it))); s2.add(key(it)); });
      return { seq, repeats, ms: cfg.ms };
    },

    validate(p) {
      if (p.seq.length !== p.repeats.length) return 'length mismatch';
      const n = p.repeats.filter(Boolean).length;
      return n >= 1 || 'no repeats';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const stage = el('div', { style: { width: '220px', height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--well)', borderRadius: '12px' } });
      const counter = el('div', { class: 'muted' });
      const btn = el('button', { class: 'primary', disabled: true, style: { fontSize: '18px', padding: '12px 28px' }, onclick: press }, 'Seen it');
      const start = el('button', { class: 'primary', onclick: run }, 'Start');
      let i = -1, pressed = [], timer = null, running = false;
      root.append(el('div', { class: 'row', style: { gap: '24px', alignItems: 'center' } }, stage,
        el('div', null, counter, el('div', { class: 'row', style: { marginTop: '10px' } }, start, btn))));
      counter.textContent = p.seq.length + ' symbols, ' + (p.ms / 1000) + 's each';
      const onKey = (e) => { if (e.code === 'Space' && running) { e.preventDefault(); press(); } };
      document.addEventListener('keydown', onKey);
      function run() {
        start.disabled = true; btn.disabled = false; running = true;
        pressed = Array(p.seq.length).fill(false);
        step();
      }
      function step() {
        i++;
        if (i >= p.seq.length) return finish();
        stage.innerHTML = '';
        stage.appendChild(glyph(p.seq[i], 170));
        counter.textContent = (i + 1) + ' / ' + p.seq.length;
        btn.style.outline = 'none';
        timer = setTimeout(() => { stage.innerHTML = ''; timer = setTimeout(step, 150); }, p.ms);
      }
      function press() {
        if (!running || i < 0 || i >= p.seq.length || pressed[i]) return;
        pressed[i] = true;
        btn.style.outline = '3px solid var(--info)';
      }
      function finish() {
        running = false; btn.disabled = true; stage.innerHTML = '';
        const total = p.repeats.filter(Boolean).length;
        let hits = 0, fa = 0;
        const missed = [];
        p.repeats.forEach((r, k) => { if (r && pressed[k]) hits++; else if (!r && pressed[k]) fa++; else if (r) missed.push(k + 1); });
        const ok = hits >= Math.ceil(total * 0.8) && fa <= 2;
        ctx.report({ solved: ok, score: hits - fa, detail: 'Hits ' + hits + '/' + total + ', false alarms ' + fa + (missed.length ? '. Missed repeats at positions ' + missed.join(', ') : '') + '.' });
      }
      return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); };
    },
  });
})();
