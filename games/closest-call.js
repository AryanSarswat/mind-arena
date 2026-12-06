/* Closest Call: arrange number and operator cards (no brackets) to land as close as possible to 1 and to 20. */
(function () {
  const MA = window.MindArena;
  const SYM = { '+': '+', '-': '−', '*': '×', '/': '÷' };

  function evalRow(nums, ops) {
    // standard precedence, no brackets
    const vals = [nums[0]], pend = [];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i], n = nums[i + 1];
      if (o === '*') vals.push(vals.pop() * n);
      else if (o === '/') { if (n === 0) return null; vals.push(vals.pop() / n); }
      else { pend.push(o); vals.push(n); }
    }
    let v = vals[0];
    for (let i = 0; i < pend.length; i++) v = pend[i] === '+' ? v + vals[i + 1] : v - vals[i + 1];
    return v;
  }
  const fmtExpr = (nums, ops) => nums.map((n, i) => (i ? SYM[ops[i - 1]] + ' ' : '') + n).join(' ');

  function solve(numbers, ops) {
    const best = { low: { d: Infinity }, high: { d: Infinity } };
    const seenOps = new Set();
    const opPerms = MA.util.permutations(ops).filter((p) => { const k = p.join(''); if (seenOps.has(k)) return false; seenOps.add(k); return true; });
    for (const np of MA.util.permutations(numbers)) {
      for (const op of opPerms) {
        const v = evalRow(np, op);
        if (v == null || !isFinite(v)) continue;
        for (const [k, t] of [['low', 1], ['high', 20]]) {
          const d = Math.abs(v - t);
          if (d < best[k].d - 1e-12) best[k] = { d, v, expr: fmtExpr(np, op) };
        }
      }
    }
    return best;
  }

  const CFG = {
    easy: { n: 4, ops: () => ['+', '-', '*'] },
    medium: { n: 4, ops: (rng) => rng.sample(['+', '-', '*', '/'], 3) },
    hard: { n: 5, ops: () => ['+', '-', '*', '/'] },
  };
  const round = (x) => Math.round(x * 10000) / 10000;

  MA.register({
    id: 'closest-call',
    title: 'Closest Call',
    skills: ['mental-math', 'strategy'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Equation Hi-Lo (S1)' }],
    summary: 'Line up number and operator cards (no brackets) to get as close as possible to 1 and, separately, to 20.',
    rules: `<p>You hold some number cards (0–10) and operator cards. Build <b>two</b> equations, each using <b>all</b> cards exactly once
      in a single row (number, operator, number, ...). There are <b>no brackets</b>: × and ÷ happen before + and −.</p>
      <p>Your <b>low</b> equation should land as close to <b>1</b> as possible and your <b>high</b> equation as close to <b>20</b> as possible.
      You score 1 point per equation that matches the best possible distance.</p>
      <p><b>Technique:</b> ÷ is your fine-tuning tool for getting near 1 (a big number ÷ a similar one). For 20, look for a product near 20
      and use + / − on the leftovers to correct the error. Remember precedence: <span class="kbd">2 + 6 × 3</span> is 20, not 24.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      // reject hands where the best possible answer is still far off (no interesting decisions)
      for (let attempt = 0; attempt < 300; attempt++) {
        const numbers = Array.from({ length: cfg.n }, () => rng.int(0, 10));
        const ops = cfg.ops(rng);
        const best = solve(numbers, ops);
        if (best.low.d > 2 || best.high.d > 3) continue;
        return { numbers, ops, best: { low: { d: best.low.d, v: best.low.v, expr: best.low.expr }, high: { d: best.high.d, v: best.high.v, expr: best.high.expr } } };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      if (p.ops.length !== p.numbers.length - 1) return 'card count mismatch';
      if (!isFinite(p.best.low.d) || !isFinite(p.best.high.d)) return 'no valid arrangement';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const res = {};
      function row(kind, target) {
        const input = el('input', { type: 'text', placeholder: 'e.g. 7 / 7 + 3 - 3', style: { width: '260px', fontSize: '17px' } });
        const out = el('span', { class: 'muted' });
        const check = () => {
          let r;
          try { r = MA.util.parseExpr(input.value); } catch (e) { out.innerHTML = '<span class="bad">' + e.message + '</span>'; return; }
          if (r.hasParens) { out.innerHTML = '<span class="bad">No brackets allowed.</span>'; return; }
          if (!MA.util.sameMultiset(r.numbers, p.numbers)) { out.innerHTML = '<span class="bad">Use every number card exactly once.</span>'; return; }
          if (r.ops.slice().sort().join('') !== p.ops.slice().sort().join('')) { out.innerHTML = '<span class="bad">Use every operator card exactly once.</span>'; return; }
          if (!isFinite(r.value)) { out.innerHTML = '<span class="bad">Division by zero.</span>'; return; }
          const d = Math.abs(r.value - target);
          res[kind] = { v: r.value, d };
          out.innerHTML = '= <b>' + round(r.value) + '</b> (distance ' + round(d) + ')';
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
        input.addEventListener('blur', check);
        return el('div', { class: 'row', style: { margin: '8px 0' } },
          el('b', { style: { width: '110px' } }, kind === 'low' ? 'Low → 1' : 'High → 20'), input, out);
      }
      const cards = el('div', { class: 'row', style: { margin: '6px 0 14px' } },
        p.numbers.map((n) => el('div', { class: 'tile', style: { padding: '10px 16px', fontSize: '22px', fontWeight: 700, cursor: 'default' } }, String(n))),
        el('span', { style: { width: '14px' } }),
        p.ops.map((o) => el('div', { class: 'tile', style: { padding: '10px 16px', fontSize: '22px', fontWeight: 700, color: 'var(--accent)', cursor: 'default' } }, SYM[o])));
      let done = false;
      const submit = () => {
        if (done) return;
        root.querySelectorAll('input').forEach((i) => i.dispatchEvent(new Event('blur')));
        if (!res.low || !res.high) { ctx.setStatus('Enter a valid low and high equation first.'); return; }
        done = true;
        const okLow = res.low.d <= p.best.low.d + 1e-9, okHigh = res.high.d <= p.best.high.d + 1e-9;
        const score = (okLow ? 1 : 0) + (okHigh ? 1 : 0);
        ctx.report({ solved: score === 2, score,
          detail: 'Best low: <b>' + p.best.low.expr + ' = ' + round(p.best.low.v) + '</b>. Best high: <b>' + p.best.high.expr + ' = ' + round(p.best.high.v) + '</b>.' });
      };
      root.append(el('div', { class: 'muted' }, 'Your cards'), cards, row('low', 1), row('high', 20),
        el('div', { class: 'row', style: { marginTop: '10px' } }, el('button', { class: 'primary', onclick: submit }, 'Lock in both'),
          el('span', { class: 'muted' }, 'Ties with the optimum count as perfect.')));
    },
  });
})();
