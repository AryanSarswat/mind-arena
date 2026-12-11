/* Odd Coin Out: find the one coin with a different weight using a balance scale and a limited number of weighings.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { nLo: 5, nHi: 9, k: 2, known: true },
    medium: { nLo: 8, nHi: 10, k: 3, known: false },
    hard: { nLo: 11, nHi: 12, k: 3, known: false },
  };
  const LETTERS = 'ABCDEFGHIJKLMNOP';

  // Exhaustive planner. State: u coins of unknown status, h coins that are heavy if odd, l coins that are light if odd.
  // N total coins, so N-u-h-l are known genuine and can pad a pan. Returns a first weighing
  // {u1,u2,h1,h2,l1,l2} (coins on left/right pan by category), {} if already decided, or null if impossible in k weighings.
  const memo = new Map();
  function plan(u, h, l, k, N) {
    const poss = 2 * u + h + l;
    if (poss <= 1) return {};
    if (k === 0 || poss > Math.pow(3, k)) return null;
    const key = [u, h, l, k, N].join(',');
    if (memo.has(key)) return memo.get(key);
    const cap = Math.pow(3, k - 1), gen = N - u - h - l;
    let found = null;
    for (let u1 = 0; u1 <= u && !found; u1++) for (let u2 = 0; u2 <= u - u1 && !found; u2++) {
      for (let h1 = 0; h1 <= h && !found; h1++) for (let h2 = 0; h2 <= h - h1 && !found; h2++) {
        for (let l1 = 0; l1 <= l && !found; l1++) for (let l2 = 0; l2 <= l - l1 && !found; l2++) {
          const left = u1 + h1 + l1, right = u2 + h2 + l2;
          if (left + right === 0 || Math.abs(left - right) > gen) continue;
          const a = [0, u1 + h1, u2 + l2], b = [0, u2 + h2, u1 + l1];
          const c = [u - u1 - u2, h - h1 - h2, l - l1 - l2];
          if (2 * a[0] + a[1] + a[2] > cap || b[1] + b[2] > cap || 2 * c[0] + c[1] + c[2] > cap) continue;
          if (plan(a[0], a[1], a[2], k - 1, N) && plan(b[0], b[1], b[2], k - 1, N) && plan(c[0], c[1], c[2], k - 1, N)) {
            found = { u1, u2, h1, h2, l1, l2 };
          }
        }
      }
    }
    memo.set(key, found);
    return found;
  }

  function startState(p) {
    return p.known ? (p.heavy ? [0, p.n, 0] : [0, 0, p.n]) : [p.n, 0, 0];
  }

  // Weigh sets of coin indices; returns -1 (left lighter), 0 (balanced), 1 (left heavier).
  function weigh(p, left, right) {
    const w = (set) => set.reduce((s, i) => s + (i === p.odd ? (p.heavy ? 1 : -1) : 0), 0);
    return Math.sign(w(left) - w(right));
  }

  MA.register({
    id: 'odd-coin',
    title: 'Odd Coin Out',
    skills: ['deduction', 'strategy'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'The Scale Game (S1, weighing deduction)' }],
    summary: 'One coin is secretly different. Find it with a balance scale in as few weighings as you are given.',
    rules: `<p>All coins look identical, but exactly <b>one is odd</b>: slightly heavier or lighter than the rest (all the others weigh the same).
      Click a coin to cycle it between the <b>left pan</b>, the <b>right pan</b> and the bench. Both pans must hold the same number of coins.
      Press <b>Weigh</b> to see whether the left side is heavier, lighter, or balanced. Your weighings are limited.</p>
      <p>On easy you are told whether the odd coin is heavy or light. On medium and hard you are not, and your final answer must name the coin
      <i>and</i> say whether it is heavy or light. Once a weighing has cleared some coins, they are known to be genuine and can pad a pan.</p>
      <p><b>Technique:</b> each weighing has three outcomes, so k weighings can separate at most 3<sup>k</sup> possibilities. Split suspects into three
      near-equal groups (left, right, bench) and, when direction is unknown, track each coin as "heavy if odd" or "light if odd" so the next weighing mixes both kinds.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const n = rng.int(cfg.nLo, cfg.nHi);
      const heavy = rng.chance(0.5);
      return { n, k: cfg.k, known: cfg.known, odd: rng.int(0, n - 1), heavy };
    },

    validate(p) {
      if (!(p.odd >= 0 && p.odd < p.n)) return 'odd coin out of range';
      const [u, h, l] = startState(p);
      if (!plan(u, h, l, p.k, p.n)) return 'not solvable in ' + p.k + ' weighings';
      // the real scale must be consistent: weighing the odd coin against a genuine one shows its direction
      const other = (p.odd + 1) % p.n;
      if (weigh(p, [p.odd], [other]) !== (p.heavy ? 1 : -1)) return 'scale inconsistent';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const side = Array(p.n).fill(0); // 0 bench, 1 left, 2 right
      let used = 0, done = false, guess = null, guessHeavy = null;
      const history = [];
      const coinEls = [];
      const SYM = { 1: '▼ left heavier', '-1': '▲ left lighter', 0: '＝ balanced' };

      const log = el('div', { class: 'log', style: { minHeight: '60px', width: '100%' } });
      const left = el('div', { class: 'row', style: { minHeight: '52px', flex: 1 } });
      const right = el('div', { class: 'row', style: { minHeight: '52px', flex: 1 } });
      const bench = el('div', { class: 'row', style: { minHeight: '52px' } });
      const weighBtn = el('button', { class: 'primary', onclick: doWeigh }, 'Weigh');
      const clearBtn = el('button', { onclick: () => { side.fill(0); refresh(); } }, 'Clear pans');
      const remaining = el('b');
      const answerBox = el('div', { class: 'row' });

      function refresh() {
        coinEls.forEach((c, i) => {
          [bench, left, right][side[i]].appendChild(c);
          c.classList.toggle('sel', guess === i);
        });
        const l = side.filter((s) => s === 1).length, r = side.filter((s) => s === 2).length;
        remaining.textContent = String(p.k - used);
        weighBtn.disabled = done || used >= p.k || l + r === 0 || !canBalance(l, r);
      }
      function canBalance(l, r) {
        if (l === r) return true;
        // coins never on a pan yet may be genuine only if a past weighing cleared them
        return Math.abs(l - r) <= cleared().size;
      }
      // Coins proven genuine by the history (computed with the same logic a player would use).
      function cleared() {
        const cand = new Set();
        for (let i = 0; i < p.n; i++) {
          if (!p.known || p.heavy) cand.add(i + 'h');
          if (!p.known || !p.heavy) cand.add(i + 'l');
        }
        history.forEach((hh) => {
          cand.forEach((c) => {
            const i = parseInt(c, 10), heavyC = c.endsWith('h');
            const inL = hh.L.includes(i), inR = hh.R.includes(i);
            const out = (inL || inR) ? (inL === heavyC ? 1 : -1) : 0;
            if (out !== hh.res) cand.delete(c);
          });
        });
        const live = new Set([...cand].map((c) => parseInt(c, 10)));
        const g = new Set();
        for (let i = 0; i < p.n; i++) if (!live.has(i)) g.add(i);
        return g;
      }
      function coinClick(i) {
        if (done) return;
        side[i] = (side[i] + 1) % 3;
        refresh();
      }
      function doWeigh() {
        const L = [], R = [];
        side.forEach((s, i) => { if (s === 1) L.push(i); if (s === 2) R.push(i); });
        const res = weigh(p, L, R);
        used++;
        history.push({ L, R, res });
        const name = (a) => a.map((i) => LETTERS[i]).join('') || '(genuine pad)';
        log.appendChild(el('div', null, '#' + used + '  ' + name(L) + '  vs  ' + name(R) + '   →   ' + SYM[res]));
        log.scrollTop = log.scrollHeight;
        side.fill(0);
        ctx.setStatus(used >= p.k ? 'No weighings left: name the odd coin.' : '');
        refresh();
      }
      function submit() {
        if (done) return;
        if (guess === null) { ctx.setStatus('Pick the suspect coin below first.'); return; }
        if (!p.known && guessHeavy === null) { ctx.setStatus('Say whether it is heavy or light.'); return; }
        done = true;
        const dirOk = p.known || guessHeavy === p.heavy;
        const ok = guess === p.odd && dirOk;
        const [u, h, l] = startState(p);
        const mv = plan(u, h, l, p.k, p.n);
        const first = mv && mv.u1 + mv.u2 + mv.h1 + mv.h2 + mv.l1 + mv.l2 ? ' A guaranteed plan starts by putting ' + (mv.u1 + mv.h1 + mv.l1) + ' coin(s) on each pan.' : '';
        ctx.report({
          solved: ok, score: ok ? 1 + (p.k - used) : 0,
          detail: 'The odd coin was <b>' + LETTERS[p.odd] + '</b> (' + (p.heavy ? 'heavy' : 'light') + '). You used ' + used + ' of ' + p.k + ' weighings.' +
            ' With ' + p.n + ' coins, ' + p.k + ' weighings can always find it.' + first,
        });
        refresh();
      }

      for (let i = 0; i < p.n; i++) {
        coinEls.push(el('div', { class: 'tile', style: { width: '46px', height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', fontWeight: 700 }, onclick: () => coinClick(i) }, LETTERS[i]));
      }
      const pick = el('select', { onchange: (e) => { guess = e.target.value === '' ? null : Number(e.target.value); refresh(); } },
        el('option', { value: '' }, 'Odd coin…'), ...coinEls.map((_, i) => el('option', { value: String(i) }, LETTERS[i])));
      answerBox.append(el('span', null, 'Answer: '), pick);
      if (!p.known) {
        answerBox.append(el('select', { onchange: (e) => { guessHeavy = e.target.value === '' ? null : e.target.value === 'h'; } },
          el('option', { value: '' }, 'heavy or light…'), el('option', { value: 'h' }, 'heavier'), el('option', { value: 'l' }, 'lighter')));
      }
      answerBox.append(el('button', { class: 'primary', onclick: submit }, 'Submit answer'));

      root.append(
        el('div', null, p.known ? 'The odd coin is ' + (p.heavy ? 'HEAVIER' : 'LIGHTER') + ' than the others. ' : 'The odd coin may be heavier or lighter. ',
          el('b', null, p.n + ' coins'), ', ', remaining, ' weighing(s) left.'),
        el('div', { class: 'row', style: { gap: '24px', margin: '12px 0', alignItems: 'flex-start' } },
          el('div', { style: { flex: 1, minWidth: '140px' } }, el('div', { class: 'muted' }, 'Left pan'), left),
          el('div', { style: { flex: 1, minWidth: '140px' } }, el('div', { class: 'muted' }, 'Right pan'), right)),
        el('div', { class: 'muted' }, 'Bench (click a coin to move it: bench → left → right)'), bench,
        el('div', { class: 'row', style: { margin: '10px 0' } }, weighBtn, clearBtn),
        log, el('div', { style: { height: '10px' } }), answerBox);
      refresh();
    },
  });
})();
