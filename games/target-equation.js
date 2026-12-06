/* Target Equation: use every number exactly once with + - × ÷ and brackets to hit the target. */
(function () {
  const MA = window.MindArena;

  // Exhaustive search: returns Map<int value, expression string> using ALL numbers.
  function reachable(nums) {
    const out = new Map();
    function rec(items) {
      if (items.length === 1) {
        const v = items[0].v;
        if (Math.abs(v - Math.round(v)) < 1e-9 && !out.has(Math.round(v))) out.set(Math.round(v), items[0].e);
        return;
      }
      for (let i = 0; i < items.length; i++) {
        for (let j = 0; j < items.length; j++) {
          if (i === j) continue;
          const a = items[i], b = items[j];
          const rest = items.filter((_, k) => k !== i && k !== j);
          const cands = [];
          if (i < j) {
            cands.push({ v: a.v + b.v, e: '(' + a.e + ' + ' + b.e + ')' });
            cands.push({ v: a.v * b.v, e: a.e + ' × ' + b.e });
          }
          cands.push({ v: a.v - b.v, e: '(' + a.e + ' − ' + b.e + ')' });
          if (Math.abs(b.v) > 1e-9) cands.push({ v: a.v / b.v, e: '(' + a.e + ' ÷ ' + b.e + ')' });
          for (const c of cands) rec(rest.concat([c]));
        }
      }
    }
    rec(nums.map((n) => ({ v: n, e: String(n) })));
    return out;
  }

  const CFG = {
    easy: { count: 4, pool: () => [1, 2, 3, 4, 5, 6, 7, 8, 9], lo: 10, hi: 36 },
    medium: { count: 4, pool: () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], lo: 37, hi: 99 },
    hard: { count: 5, pool: () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 50, 75], lo: 101, hi: 499 },
  };

  MA.register({
    id: 'target-equation',
    title: 'Target Equation',
    skills: ['mental-math'],
    inspiredBy: [
      { show: 'The Genius', game: 'Expression Auction (build an equation equal to a target)' },
      { show: "The Devil's Plan", game: 'Equation Hi-Lo (number + operator cards)' },
    ],
    summary: 'Use every number exactly once with + − × ÷ and brackets to make the target.',
    rules: `<p>Combine <b>all</b> the given numbers, each exactly once, with + − × ÷ and brackets so the result equals the target.
      Fractions are allowed mid-way. Type your expression (use <span class="kbd">*</span> or <span class="kbd">x</span> for ×,
      <span class="kbd">/</span> for ÷) and press Enter.</p>
      <p><b>Technique:</b> work backwards. Factor the target (e.g. 72 = 8 × 9) and ask which sub-groups of numbers can make each factor;
      or get close with a big product and fix the remainder with the small numbers.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'easy',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const pool = cfg.pool();
        const nums = level === 'hard'
          ? rng.sample([25, 50, 75], 1).concat(rng.sample(pool.filter((x) => x <= 10), 4))
          : Array.from({ length: cfg.count }, () => rng.pick(pool));
        const map = reachable(nums);
        const targets = [...map.keys()].filter((v) => v >= cfg.lo && v <= cfg.hi);
        if (targets.length) {
          const target = rng.pick(targets);
          return { numbers: rng.shuffle(nums), target, solution: map.get(target) };
        }
      }
      throw new Error('could not generate');
    },

    validate(p) {
      const r = MA.util.parseExpr(p.solution);
      if (Math.abs(r.value - p.target) > 1e-6) return 'solution value ' + r.value + ' != ' + p.target;
      if (!MA.util.sameMultiset(r.numbers, p.numbers)) return 'solution uses wrong numbers';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const input = el('input', { type: 'text', placeholder: 'e.g. (8 - 2) * 4 + 3', style: { width: '320px', fontSize: '18px' } });
      const feedback = el('div', { class: 'status' });
      let attempts = 0, hintLevel = 0, done = false;
      const check = () => {
        if (done) return;
        let r;
        try { r = MA.util.parseExpr(input.value); }
        catch (e) { feedback.innerHTML = '<span class="bad">' + e.message + '</span>'; return; }
        attempts++;
        if (!MA.util.sameMultiset(r.numbers, p.numbers)) {
          feedback.innerHTML = '<span class="bad">Use each of ' + p.numbers.join(', ') + ' exactly once (you used ' + (r.numbers.join(', ') || 'none') + ').</span>';
          return;
        }
        if (Math.abs(r.value - p.target) < 1e-9) {
          done = true;
          ctx.report({ solved: true, score: Math.max(0, 3 - hintLevel), detail: attempts + ' attempt(s), ' + hintLevel + ' hint(s). One known solution: ' + p.solution });
        } else {
          feedback.innerHTML = '<span class="bad">That makes ' + (Math.round(r.value * 1000) / 1000) + ', off by ' + (Math.round(Math.abs(r.value - p.target) * 1000) / 1000) + '.</span>';
        }
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      const hint = () => {
        hintLevel++;
        const sol = p.solution;
        if (hintLevel === 1) {
          // innermost bracket of the known solution
          const m = sol.match(/\(([^()]+)\)/);
          feedback.innerHTML = 'Hint: one solution contains <b>' + (m ? m[1] : sol.split(' ')[0]) + '</b>.';
        } else {
          done = true;
          ctx.report({ solved: false, detail: 'One solution: <b>' + sol + '</b>' });
        }
      };
      root.append(
        el('div', { style: { fontSize: '15px' }, class: 'muted' }, 'Numbers'),
        el('div', { class: 'row', style: { margin: '6px 0 14px' } }, p.numbers.map((n) =>
          el('div', { class: 'tile', style: { padding: '10px 16px', fontSize: '24px', fontWeight: 700, cursor: 'default' },
            onclick: () => { input.value += (input.value && !/[\s(+\-*/x×÷]$/.test(input.value) ? ' ' : '') + n; input.focus(); } }, String(n)))),
        el('div', { class: 'muted' }, 'Target'),
        el('div', { style: { fontSize: '40px', fontWeight: 800, color: 'var(--accent)', margin: '2px 0 14px' } }, String(p.target)),
        el('div', { class: 'row' }, input, el('button', { class: 'primary', onclick: check }, 'Check'), el('button', { class: 'ghost', onclick: hint }, 'Hint / reveal')),
        feedback);
      input.focus();
    },
  });
})();
