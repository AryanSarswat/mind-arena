/* Take-Away Duel: last-move-wins token game against an AI; you move first from a position that is winning with perfect play.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { heaps: 1, nLo: 14, nHi: 30, sets: [[1, 2], [1, 2, 3], [1, 2, 3, 4]], maxWin: 99 },
    medium: { heaps: 1, nLo: 18, nHi: 40, sets: [[1, 3, 4], [2, 3, 5], [1, 4, 6], [2, 5, 6], [1, 3, 5, 6]], maxWin: 2 },
    hard: { heaps: 2, nLo: 9, nHi: 22, sets: [[1, 3, 4], [2, 3, 5], [1, 4, 6], [2, 5, 6], [3, 4, 7], [1, 5, 7]], maxWin: 2 },
  };

  // Grundy values 0..max for the subtraction game with move set S.
  function grundyTable(S, max) {
    const g = [0];
    for (let n = 1; n <= max; n++) {
      const seen = new Set();
      S.forEach((s) => { if (s <= n) seen.add(g[n - s]); });
      let m = 0;
      while (seen.has(m)) m++;
      g.push(m);
    }
    return g;
  }

  // Winning moves [heapIndex, amount] for the player to move, via Sprague-Grundy.
  function winningMoves(heaps, S) {
    const g = grundyTable(S, Math.max(0, ...heaps));
    const x = heaps.reduce((a, h) => a ^ g[h], 0);
    const out = [];
    heaps.forEach((h, i) => S.forEach((s) => {
      if (s <= h && (x ^ g[h] ^ g[h - s]) === 0) out.push([i, s]);
    }));
    return out;
  }

  // Independent brute-force check (no Grundy values): does the player to move win?
  function bruteWins(heaps, S, memo) {
    const key = heaps.slice().sort((a, b) => a - b).join(',');
    if (memo.has(key)) return memo.get(key);
    let win = false;
    for (let i = 0; i < heaps.length && !win; i++) {
      for (const s of S) {
        if (s > heaps[i]) continue;
        const next = heaps.slice();
        next[i] -= s;
        if (!bruteWins(next, S, memo)) { win = true; break; }
      }
    }
    memo.set(key, win);
    return win;
  }

  MA.register({
    id: 'take-away-duel',
    title: 'Take-Away Duel',
    skills: ['strategy', 'deduction'],
    inspiredBy: [{ show: 'The Genius', game: 'Last-move-wins take-away matches' }],
    summary: 'Take turns removing tokens with a fixed set of allowed amounts against a perfect AI; whoever takes the last token wins.',
    rules: `<p>One or two piles of tokens sit on the table. On your turn pick a pile and remove exactly one of the
      <b>allowed amounts</b> shown (you cannot remove more than the pile holds). Then the AI moves. Whoever removes the
      <b>last token</b> wins.</p>
      <p>You always move first from a position that wins with perfect play, but the AI never blunders, so one slip
      hands it the game. On hard there are two piles that you must treat as one combined game.</p>
      <p><b>Technique:</b> work backwards. A pile size is <i>losing</i> for the player to move if every allowed move leads to a
      winning size for the opponent (0 is losing). Mark sizes 0, 1, 2, … as L or W in turn: a size is W if some move reaches an L.
      With a single pile, always move to an L size. With two piles, give each size a Grundy number (the smallest
      number not reached by any move, e.g. g(n) = mex of g(n - s)) and move so the XOR of the piles' numbers becomes 0.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 500; attempt++) {
        const S = rng.pick(cfg.sets).slice();
        const heaps = Array.from({ length: cfg.heaps }, () => rng.int(cfg.nLo, cfg.nHi));
        const wins = winningMoves(heaps, S);
        if (!wins.length || wins.length > cfg.maxWin) continue;
        // Reject trivial positions where nearly every move wins.
        const all = heaps.reduce((a, h) => a + S.filter((s) => s <= h).length, 0);
        if (wins.length * 2 > all && level !== 'easy') continue;
        return { heaps, moves: S, winning: wins };
      }
      // Fallback: simple single-pile position, always winning for the first player.
      const S = [1, 2, 3];
      return { heaps: [10], moves: S, winning: winningMoves([10], S) };
    },

    validate(p) {
      if (!p.heaps.length || !p.moves.length) return 'empty puzzle';
      const memo = new Map();
      if (!bruteWins(p.heaps, p.moves, memo)) return 'start position is not winning';
      const expected = [];
      p.heaps.forEach((h, i) => p.moves.forEach((s) => {
        if (s > h) return;
        const next = p.heaps.slice();
        next[i] -= s;
        if (!bruteWins(next, p.moves, memo)) expected.push(i + ':' + s);
      }));
      const got = p.winning.map((m) => m[0] + ':' + m[1]);
      if (expected.sort().join() !== got.sort().join()) return 'winning moves mismatch';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const heaps = p.heaps.slice();
      let done = false, turns = 0, locked = false, timer = null;
      const hist = [];
      const board = el('div');
      const logBox = el('div', { class: 'log' });

      root.append(
        el('div', { class: 'row' }, 'Allowed amounts: ', ...p.moves.map((s) => el('span', { class: 'tile', style: { minWidth: '34px', textAlign: 'center', padding: '4px 8px' } }, String(s)))),
        board,
        el('div', { class: 'muted', style: { marginTop: '10px' } }, 'Move log'), logBox);
      paint();

      function paint() {
        board.innerHTML = '';
        heaps.forEach((h, i) => {
          const dots = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', maxWidth: '420px', minHeight: '20px' } });
          for (let k = 0; k < h; k++) {
            dots.append(el('span', { style: { width: '16px', height: '16px', borderRadius: '50%', background: '#4a8fe7', display: 'inline-block' } }));
          }
          const btns = p.moves.map((s) => el('button', {
            disabled: done || locked || s > h,
            onclick: () => play(i, s),
          }, 'Take ' + s));
          board.append(el('div', { style: { margin: '10px 0' } },
            el('div', null, (heaps.length > 1 ? 'Pile ' + (i + 1) + ': ' : 'Pile: '), el('b', null, String(h))),
            dots, el('div', { class: 'row', style: { marginTop: '6px' } }, ...btns)));
        });
      }

      function total() { return heaps.reduce((a, b) => a + b, 0); }
      function name(i) { return heaps.length > 1 ? 'pile ' + (i + 1) : 'the pile'; }

      function finish(solved) {
        done = true;
        paint();
        const first = p.winning.map((m) => (heaps.length > 1 ? 'pile ' + (m[0] + 1) + ': ' : '') + 'take ' + m[1]).join(' or ');
        ctx.report({
          solved, score: solved ? 1 : 0,
          detail: (solved ? 'You took the last token. ' : 'The AI took the last token. ')
            + 'Winning first move(s) from the start: ' + first + '. Sizes were ' + p.heaps.join(' and ') + ' with moves {' + p.moves.join(', ') + '}.',
        });
      }

      function play(i, s) {
        if (done || locked || s > heaps[i]) return;
        heaps[i] -= s;
        turns++;
        logBox.append(el('div', null, 'You: take ' + s + ' from ' + name(i)));
        ctx.setStatus('');
        if (total() === 0) { finish(true); return; }
        locked = true;
        paint();
        timer = setTimeout(aiMove, 450);
      }

      function aiMove() {
        timer = null;
        if (done) return;
        let moves = winningMoves(heaps, p.moves);
        if (!moves.length) {
          moves = [];
          heaps.forEach((h, i) => p.moves.forEach((s) => { if (s <= h) moves.push([i, s]); }));
        }
        const [i, s] = ctx.rng.pick(moves);
        heaps[i] -= s;
        logBox.append(el('div', null, 'AI: take ' + s + ' from ' + name(i)));
        locked = false;
        if (total() === 0) { finish(false); return; }
        paint();
      }

      return () => { if (timer) clearTimeout(timer); };
    },
  });
})();
