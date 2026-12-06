/* Balance Order: sort hidden weights using a limited number of balance-scale weighings. */
(function () {
  const MA = window.MindArena;
  const COLORS = ['#e5604d', '#f2c94c', '#4a8fe7', '#4cc38a', '#b46ee8', '#ef8fc2'];
  const NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];
  const CFG = { easy: { n: 4, budget: 5 }, medium: { n: 5, budget: 7 }, hard: { n: 6, budget: 10 } };

  MA.register({
    id: 'balance-order',
    title: 'Balance Order',
    skills: ['deduction', 'strategy'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'The Scale Game (S1 prize match: deduce mineral weights with a balance)' }],
    summary: 'Order hidden weights from lightest to heaviest using a balance scale and a strict weighing budget.',
    rules: `<p>Each coloured cube has a different hidden whole-number weight. Put any cubes on the left and right pans
      (click a cube to cycle: off → left → right) and press <b>Weigh</b>. The scale only tells you which side is heavier, or that they balance.</p>
      <p>You have a limited number of weighings. Then click the cubes in order from <b>lightest to heaviest</b> and submit.</p>
      <p><b>Technique:</b> the budget is the information-theoretic minimum for pairwise comparisons (e.g. 7 weighings for 5 items,
      since 5! = 120 &lt; 2<sup>7</sup>). Plan like merge-insertion sort: compare pairs, order the winners, then binary-insert the losers.
      Weighing groups (A+B vs C) can give extra information about the size of gaps.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const weights = rng.sample(Array.from({ length: 20 }, (_, i) => i + 1), cfg.n);
      return { weights, budget: cfg.budget };
    },

    validate(p) {
      return new Set(p.weights).size === p.weights.length || 'weights must be distinct';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const n = p.weights.length;
      const side = Array(n).fill(0); // 0 off, 1 left, 2 right
      let used = 0, order = [], done = false;
      const logBox = el('div', { class: 'log' });
      const budgetEl = el('div');
      const pans = el('div', { class: 'row' });
      const answerRow = el('div', { class: 'row', style: { minHeight: '48px' } });
      const cube = (i, small) => el('div', {
        class: 'tile', style: { width: small ? '40px' : '56px', height: small ? '40px' : '56px', background: COLORS[i], color: '#111',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '20px' },
      }, NAMES[i]);

      const cubeRow = el('div', { class: 'row' });
      const cubeEls = [];
      for (let i = 0; i < n; i++) {
        const c = cube(i);
        const tag = el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '12px' } }, 'off');
        ctx.util.pressable(c, 'Cube ' + NAMES[i] + ': cycle off, left pan, right pan');
        c.addEventListener('click', () => { if (done) return; side[i] = (side[i] + 1) % 3; paint(); });
        cubeEls.push({ c, tag });
        cubeRow.append(el('div', null, c, tag));
      }
      const pickRow = el('div', { class: 'row' });
      for (let i = 0; i < n; i++) {
        const c = cube(i, true);
        ctx.util.pressable(c, 'Add cube ' + NAMES[i] + ' to your answer');
        c.addEventListener('click', () => { if (done || order.includes(i)) return; order.push(i); paint(); });
        pickRow.appendChild(c);
      }
      const weighBtn = el('button', { class: 'primary', onclick: weigh }, 'Weigh');
      root.append(
        el('div', { class: 'muted' }, 'Click cubes to place them on a pan'), cubeRow,
        el('div', { class: 'row', style: { margin: '10px 0' } }, weighBtn, budgetEl),
        pans,
        el('div', { class: 'muted', style: { marginTop: '10px' } }, 'Weighing log'), logBox,
        el('div', { class: 'muted', style: { marginTop: '14px' } }, 'Your answer: click cubes from lightest to heaviest'), pickRow, answerRow,
        el('div', { class: 'row', style: { marginTop: '8px' } },
          el('button', { onclick: () => { order = []; paint(); } }, 'Clear answer'),
          el('button', { class: 'primary', onclick: submit }, 'Submit order')));
      paint();

      function names(s) { return side.map((v, i) => (v === s ? NAMES[i] : null)).filter(Boolean).join('+') || '∅'; }
      function paint() {
        budgetEl.innerHTML = 'Weighings left: <b>' + (p.budget - used) + '</b> / ' + p.budget;
        weighBtn.disabled = done || used >= p.budget;
        cubeEls.forEach(({ c, tag }, i) => {
          tag.textContent = ['off', 'left', 'right'][side[i]];
          c.style.outline = side[i] ? '3px solid ' + (side[i] === 1 ? 'var(--info)' : 'var(--text)') : '';
        });
        pans.innerHTML = '';
        pans.append(el('span', null, 'Left: ', el('b', null, names(1))), el('span', { class: 'muted' }, ' vs '), el('span', null, 'Right: ', el('b', null, names(2))));
        answerRow.innerHTML = '';
        order.forEach((i, k) => { answerRow.append(cube(i, true)); if (k < order.length - 1) answerRow.append(el('span', { class: 'muted' }, '<')); });
      }
      function weigh() {
        if (done || used >= p.budget) return;
        const L = side.map((v, i) => (v === 1 ? p.weights[i] : 0)).reduce((a, b) => a + b, 0);
        const R = side.map((v, i) => (v === 2 ? p.weights[i] : 0)).reduce((a, b) => a + b, 0);
        if (!side.includes(1) || !side.includes(2)) { ctx.setStatus('Put at least one cube on each pan.'); return; }
        used++;
        const res = L > R ? 'LEFT heavier' : R > L ? 'RIGHT heavier' : 'balanced';
        const sym = L > R ? '>' : R > L ? '<' : '=';
        logBox.append(el('div', null, used + '. ' + names(1) + ' ' + sym + ' ' + names(2) + '  (' + res + ')'));
        ctx.setStatus('');
        paint();
      }
      function submit() {
        if (done) return;
        if (order.length !== n) { ctx.setStatus('Order all ' + n + ' cubes first.'); return; }
        done = true;
        const truth = p.weights.map((w, i) => i).sort((a, b) => p.weights[a] - p.weights[b]);
        const ok = truth.every((v, k) => v === order[k]);
        const correctPos = truth.filter((v, k) => v === order[k]).length;
        paint();
        ctx.report({ solved: ok, score: correctPos, detail: 'True order: ' + truth.map((i) => NAMES[i] + '(' + p.weights[i] + ')').join(' < ') + '. Weighings used: ' + used + '.' });
      }
    },
  });
})();
