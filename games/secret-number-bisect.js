/* Higher-Lower Budget: find a hidden number with "higher/lower" feedback while every wrong guess costs money.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // mode 'value': guessing k costs k. mode 'custom': every number has its own (visible) price.
  const CFG = {
    easy: { nLo: 8, nHi: 10, mode: 'value', slack: 3 },
    medium: { nLo: 12, nHi: 16, mode: 'value', slack: 1 },
    hard: { nLo: 12, nHi: 16, mode: 'custom', slack: 0 },
  };

  // Minimax cost table (bottom-up). f[l][r] = cheapest worst-case spend to find a number in [l, r];
  // the best first guess is stored in g[l][r]. Numbers are 1..n, price[k-1] is the cost of a wrong guess at k.
  function solveTable(price) {
    const n = price.length;
    const f = [], g = [];
    for (let l = 0; l <= n + 1; l++) { f.push(Array(n + 2).fill(0)); g.push(Array(n + 2).fill(0)); }
    for (let len = 2; len <= n; len++) {
      for (let l = 1; l + len - 1 <= n; l++) {
        const r = l + len - 1;
        let best = Infinity, bk = l;
        for (let k = l; k <= r; k++) {
          const left = k > l ? f[l][k - 1] : 0, right = k < r ? f[k + 1][r] : 0;
          const c = price[k - 1] + Math.max(left, right);
          if (c < best) { best = c; bk = k; }
        }
        f[l][r] = best; g[l][r] = bk;
      }
    }
    return { f, g };
  }

  // Independent top-down check of the same recurrence (memoised recursion).
  function worstCase(price) {
    const memo = new Map();
    const rec = (l, r) => {
      if (l >= r) return 0;
      const key = l * 100 + r;
      if (memo.has(key)) return memo.get(key);
      let best = Infinity;
      for (let k = l; k <= r; k++) best = Math.min(best, price[k - 1] + Math.max(rec(l, k - 1), rec(k + 1, r)));
      memo.set(key, best);
      return best;
    };
    return rec(1, price.length);
  }

  MA.register({
    id: 'secret-number-bisect',
    title: 'Higher-Lower Budget',
    skills: ['deduction', 'strategy'],
    inspiredBy: [{ show: 'The Genius', game: 'Number-guessing matches (generic)' }],
    summary: 'Find a hidden number with higher/lower hints, but every wrong guess costs money and your budget is tight.',
    rules: `<p>A secret whole number lies in the shown range. Click a number to guess it. A wrong guess tells you whether the secret is
      <b>higher</b> or <b>lower</b>, and <b>costs</b> the price printed on that number. A correct guess is free.</p>
      <p>Your <b>budget</b> is set so that a perfect strategy always fits, whatever the secret is. If your total spending exceeds
      the budget before you find the number, you lose. On easy and medium a guess costs its own value; on hard each number has its own price.</p>
      <p><b>Technique:</b> don't just halve the range. Expensive numbers are costly to probe, so guess <i>cheaper</i> numbers that still split the
      remaining candidates, and plan for the worst case: for each guess k, the worst outcome is price(k) plus the cost of the more expensive side.
      Work from tiny ranges upwards (a range of 2 costs the cheaper price; a range of 3 usually starts in the middle).</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const n = rng.int(cfg.nLo, cfg.nHi);
        const price = cfg.mode === 'value'
          ? Array.from({ length: n }, (_, i) => i + 1)
          : Array.from({ length: n }, () => rng.int(1, 9));
        const { f, g } = solveTable(price);
        const opt = f[1][n];
        const secret = rng.int(1, n);
        // reject trivial instances: the optimal first guess must not be the secret
        if (g[1][n] === secret) continue;
        return { n, price, secret, optimal: opt, budget: opt + cfg.slack, first: g[1][n] };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      if (p.price.length !== p.n) return 'price length mismatch';
      if (!(p.secret >= 1 && p.secret <= p.n)) return 'secret out of range';
      if (p.price.some((c) => !(c >= 1))) return 'bad price';
      const w = worstCase(p.price);
      if (w !== p.optimal) return 'optimal mismatch ' + w + ' vs ' + p.optimal;
      if (p.budget < w) return 'budget below worst case';
      if (w < 1) return 'degenerate';
      // following the stored optimal strategy must find the secret within budget
      const { g } = solveTable(p.price);
      let l = 1, r = p.n, spent = 0, steps = 0;
      while (steps++ <= p.n) {
        const k = l === r ? l : g[l][r];
        if (k === p.secret) return spent <= p.budget || 'optimal play exceeds budget';
        spent += p.price[k - 1];
        if (p.secret < k) r = k - 1; else l = k + 1;
      }
      return 'strategy did not terminate';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let lo = 1, hi = p.n, spent = 0, guesses = 0, done = false;
      const tiles = [];
      const log = el('div', { class: 'log', style: { minHeight: '60px', width: '100%' } });
      const spentEl = el('b');
      const showMoney = () => { spentEl.textContent = spent + ' / ' + p.budget; spentEl.className = spent > p.budget ? 'bad' : ''; };

      function refresh() {
        tiles.forEach((t, i) => {
          const k = i + 1;
          t.style.opacity = k < lo || k > hi ? '0.25' : '1';
        });
        showMoney();
      }
      function finish(solved, note) {
        done = true;
        tiles.forEach((t) => { t.style.cursor = 'default'; });
        ctx.report({ solved, score: solved ? Math.max(1, p.budget - spent + 1) : 0,
          detail: note + ' The secret was <b>' + p.secret + '</b>. Perfect play guarantees finding any number for at most <b>' + p.optimal +
            '</b>; its first guess here is <b>' + p.first + '</b> (price ' + p.price[p.first - 1] + ').' });
      }
      function guess(k) {
        if (done) return;
        if (k < lo || k > hi) { ctx.setStatus('That number is already ruled out.'); return; }
        guesses++;
        if (k === p.secret) {
          log.appendChild(el('div', { class: 'good' }, '#' + guesses + '  ' + k + '  → correct! (free)'));
          tiles[k - 1].classList.add('sel');
          finish(true, 'Found it with ' + spent + ' of ' + p.budget + ' spent.');
          return;
        }
        spent += p.price[k - 1];
        if (p.secret > k) lo = k + 1; else hi = k - 1;
        log.appendChild(el('div', null, '#' + guesses + '  ' + k + '  → ' + (p.secret > k ? 'higher' : 'lower') + '   (−' + p.price[k - 1] + ', total ' + spent + ')'));
        log.scrollTop = log.scrollHeight;
        refresh();
        if (spent > p.budget) finish(false, 'Out of budget.');
        else if (lo === hi) ctx.setStatus('Only one candidate left: ' + lo + '. Guessing it is free.');
        else ctx.setStatus('Candidates: ' + lo + ' to ' + hi + '.');
      }

      const board = el('div', { class: 'row', style: { margin: '10px 0' } },
        Array.from({ length: p.n }, (_, i) => {
          const t = el('div', { class: 'tile', style: { padding: '8px 12px', textAlign: 'center', minWidth: '46px' }, onclick: () => guess(i + 1) },
            el('div', { style: { fontSize: '20px', fontWeight: 700 } }, String(i + 1)),
            el('div', { class: 'muted', style: { fontSize: '12px' } }, '$' + p.price[i]));
          tiles.push(t);
          return t;
        }));
      root.append(
        el('div', { class: 'row' }, el('span', null, 'Spent / budget: '), spentEl, el('span', { class: 'muted' }, '(wrong guesses pay the price under the number)')),
        board, log);
      refresh();
      ctx.setStatus('Candidates: 1 to ' + p.n + '.');
    },
  });
})();
