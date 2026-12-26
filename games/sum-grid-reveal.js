/* Sum Grid Reveal: a grid of hidden digits comes with row and column sums; reveal as few cells as you can, then deduce the rest.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { n: 3, slack: 2 },
    medium: { n: 4, slack: 1 },
    hard: { n: 5, slack: 0 },
  };
  const MAXD = 9;

  // Cells left hidden must form a forest in the row/column graph; a random spanning tree
  // of the 2n row/column nodes gives 2n-1 hidden cells, so the rest (n-1)^2 are the par reveals.
  function spanningTreeCells(rng, n) {
    const parent = Array.from({ length: 2 * n }, (_, i) => i);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const all = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) all.push([r, c]);
    const tree = [];
    for (const [r, c] of rng.shuffle(all)) {
      const a = find(r), b = find(n + c);
      if (a !== b) { parent[a] = b; tree.push([r, c]); }
    }
    return tree;
  }

  // Independent solution counter (stops at `limit`): digits 0..MAXD, known cells fixed.
  function countSolutions(n, rowSums, colSums, known, limit) {
    const rowRem = rowSums.slice(), colRem = colSums.slice();
    const rowUnk = Array(n).fill(0), colUnk = Array(n).fill(0);
    const unknown = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = known[r][c];
        if (v == null) { unknown.push([r, c]); rowUnk[r]++; colUnk[c]++; } else { rowRem[r] -= v; colRem[c] -= v; }
      }
    }
    let count = 0;
    function go(i) {
      if (count >= limit) return;
      if (i === unknown.length) {
        if (rowRem.every((x) => x === 0) && colRem.every((x) => x === 0)) count++;
        return;
      }
      const [r, c] = unknown[i];
      rowUnk[r]--; colUnk[c]--;
      for (let v = 0; v <= MAXD; v++) {
        const rr = rowRem[r] - v, cr = colRem[c] - v;
        if (rr < 0 || cr < 0 || rr > MAXD * rowUnk[r] || cr > MAXD * colUnk[c]) continue;
        if (rowUnk[r] === 0 && rr !== 0) continue;
        if (colUnk[c] === 0 && cr !== 0) continue;
        rowRem[r] = rr; colRem[c] = cr;
        go(i + 1);
        rowRem[r] += v; colRem[c] += v;
      }
      rowUnk[r]++; colUnk[c]++;
    }
    go(0);
    return count;
  }

  MA.register({
    id: 'sum-grid-reveal',
    title: 'Sum Grid Reveal',
    skills: ['deduction', 'mental-math'],
    inspiredBy: [{ show: 'The Genius', game: 'Hidden-number grid deduction (idea: sum clues, buy reveals)' }],
    summary: 'Digits hide in a grid; you see only row and column sums. Reveal as few cells as possible, deduce the rest.',
    rules: `<p>A square grid holds hidden digits from 0 to 9. The <b>sum of every row</b> and <b>every column</b> is shown.
      Press <b>Show</b> under a cell to reveal it (each reveal is counted). Type your answer into every cell that is still
      hidden and press <b>Submit</b> (one attempt).</p>
      <p>You win if every cell is right <b>and</b> you used no more reveals than the <b>limit</b> shown. A perfect plan always
      exists with the par number of reveals.</p>
      <p><b>Technique:</b> a hidden cell is only forced if its row or column sum is otherwise known. Treat rows and columns as
      points and hidden cells as links between them: if the hidden cells never form a loop, you can peel them off one by one
      (a row with a single hidden cell gives it away). Hence choose hidden cells that form a tree, which leaves exactly
      (n-1)&times;(n-1) cells to reveal. Digits at the extremes (a row summing to 0 or 9&times;n) can save reveals.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const { n, slack } = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const grid = Array.from({ length: n }, () => Array.from({ length: n }, () => rng.int(0, MAXD)));
        const flat = grid.flat();
        if (new Set(flat).size < 4) continue;
        const rowSums = grid.map((row) => row.reduce((a, b) => a + b, 0));
        const colSums = Array.from({ length: n }, (_, c) => grid.reduce((a, row) => a + row[c], 0));
        const hidden = spanningTreeCells(rng, n);
        const hs = new Set(hidden.map(([r, c]) => r + ',' + c));
        const reveal = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!hs.has(r + ',' + c)) reveal.push([r, c]);
        return { n, grid, rowSums, colSums, par: reveal.length, limit: reveal.length + slack, plan: reveal };
      }
      throw new Error('generation failed');
    },

    validate(p) {
      const n = p.n;
      if (p.grid.length !== n) return 'bad grid';
      for (let r = 0; r < n; r++) {
        if (p.grid[r].reduce((a, b) => a + b, 0) !== p.rowSums[r]) return 'row sum mismatch';
        if (p.grid.reduce((a, row) => a + row[r], 0) !== p.colSums[r]) return 'column sum mismatch';
      }
      if (p.par !== (n - 1) * (n - 1) || p.plan.length !== p.par) return 'par mismatch';
      const known = Array.from({ length: n }, () => Array(n).fill(null));
      p.plan.forEach(([r, c]) => { known[r][c] = p.grid[r][c]; });
      if (countSolutions(n, p.rowSums, p.colSums, known, 2) !== 1) return 'plan does not determine the grid uniquely';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const n = p.n;
      const shown = Array.from({ length: n }, () => Array(n).fill(false));
      const inputs = {};
      let reveals = 0, done = false;

      const table = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(' + (n + 1) + ', auto)', gap: '6px', justifyContent: 'start', margin: '10px 0' } });
      const counter = el('div', { class: 'row' });
      const submit = el('button', { class: 'primary', onclick: finish }, 'Submit grid');
      root.append(counter, table, el('div', { class: 'row' }, submit));
      paint();

      function paint() {
        counter.innerHTML = '';
        counter.append(el('span', null, 'Reveals used: '), el('b', null, String(reveals)),
          el('span', { class: 'muted' }, ' (limit ' + p.limit + ')'));
        ctx.setStatus(reveals > p.limit ? 'Over the reveal limit: this attempt can no longer win.' : '');
        const saved = {};
        Object.keys(inputs).forEach((k) => { saved[k] = inputs[k].value; delete inputs[k]; });
        table.innerHTML = '';
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            const key = r + ',' + c;
            if (shown[r][c]) {
              table.append(el('div', { class: 'tile', style: { width: '56px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', cursor: 'default' } }, String(p.grid[r][c])));
            } else {
              const inp = el('input', { type: 'number', min: '0', max: '9', 'aria-label': 'row ' + (r + 1) + ' column ' + (c + 1), style: { width: '48px', textAlign: 'center' } });
              if (saved[key] != null) inp.value = saved[key];
              inputs[key] = inp;
              table.append(el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', width: '56px' } },
                inp, el('button', { disabled: done, style: { fontSize: '11px', padding: '1px 6px' }, onclick: () => { shown[r][c] = true; reveals++; paint(); } }, 'Show')));
            }
          }
          table.append(el('div', { style: { alignSelf: 'center', fontWeight: 'bold', paddingLeft: '8px' } }, '= ' + p.rowSums[r]));
        }
        for (let c = 0; c < n; c++) table.append(el('div', { style: { textAlign: 'center', fontWeight: 'bold' } }, '= ' + p.colSums[c]));
      }

      function finish() {
        if (done) return;
        done = true;
        submit.disabled = true;
        let wrong = 0;
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (shown[r][c]) continue;
            const v = inputs[r + ',' + c].value;
            if (v === '' || Number(v) !== p.grid[r][c]) wrong++;
          }
        }
        const solved = wrong === 0 && reveals <= p.limit;
        const rows = p.grid.map((row) => row.join(' ')).join(' / ');
        const plan = p.plan.map(([r, c]) => '(' + (r + 1) + ',' + (c + 1) + ')').join(' ');
        let msg;
        if (solved) msg = 'Correct with ' + reveals + ' reveals.';
        else if (wrong) msg = wrong + ' hidden cell(s) wrong or empty.';
        else msg = 'All correct, but ' + reveals + ' reveals exceeds the limit of ' + p.limit + '.';
        paint();
        ctx.report({
          solved, score: solved ? 1 : 0,
          detail: msg + ' Grid (row by row): ' + rows + '. A par plan reveals ' + p.par + ' cells: ' + plan
            + ' (row,column), leaving a tree of hidden cells that the sums peel off one at a time.',
        });
      }
    },
  });
})();
