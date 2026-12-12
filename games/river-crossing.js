/* River Crossing Planner: ferry every item across a river with a small boat while forbidden pairs are never left alone. */
(function () {
  const MA = window.MindArena;

  // Items n, boat capacity (besides the rower), conflict edges, crossing range for the optimum, optional slack over par.
  const CFG = {
    easy: { n: 4, cap: 1, edges: [2, 3], minPar: 7, maxPar: 9, slack: null },
    medium: { n: 5, cap: 2, edges: [4, 6], minPar: 7, maxPar: 11, slack: 4 },
    hard: { n: 6, cap: 2, edges: [6, 9], minPar: 9, maxPar: 15, slack: 2 },
  };
  const LABELS = 'ABCDEF';

  function bitCount(x) { let k = 0; while (x) { x &= x - 1; k++; } return k; }

  // A bank without the boat is safe when no conflicting pair is on it.
  function safeBank(mask, conflicts) {
    for (const [a, b] of conflicts) if ((mask >> a & 1) && (mask >> b & 1)) return false;
    return true;
  }

  // Submasks of `mask` with at most cap bits (including 0 = rower crosses alone).
  function loads(mask, cap) {
    const out = [];
    for (let s = mask; ; s = (s - 1) & mask) {
      if (bitCount(s) <= cap) out.push(s);
      if (s === 0) break;
    }
    return out;
  }

  // BFS over (items on the start bank, boat side). Returns shortest list of loads (bitmasks), or null.
  function solve(n, cap, conflicts) {
    const all = (1 << n) - 1;
    const key = (left, side) => left * 2 + side;
    const prev = new Map();
    prev.set(key(all, 0), null);
    let frontier = [[all, 0]];
    while (frontier.length) {
      const next = [];
      for (const [left, side] of frontier) {
        const here = side === 0 ? left : all & ~left;
        for (const load of loads(here, cap)) {
          const nl = side === 0 ? left & ~load : left | load;
          const leftBehind = side === 0 ? nl : all & ~nl;
          if (!safeBank(leftBehind, conflicts)) continue;
          const k = key(nl, 1 - side);
          if (prev.has(k)) continue;
          prev.set(k, { from: key(left, side), load });
          if (nl === 0) {
            const path = [];
            let cur = prev.get(k), ck = k;
            while (cur) { path.push(cur.load); ck = cur.from; cur = prev.get(ck); }
            return path.reverse();
          }
          next.push([nl, 1 - side]);
        }
      }
      frontier = next;
    }
    return null;
  }

  // Independent check: iterative deepening over explicit item arrays; returns the minimum crossings or Infinity.
  function bruteMin(n, cap, conflicts, maxDepth) {
    const bad = (side, boatSide) => {
      // side[i] = 0 (start) or 1 (far). The bank without the boat must be conflict free.
      for (const [a, b] of conflicts) if (side[a] === side[b] && side[a] !== boatSide) return true;
      return false;
    };
    function dfs(side, boatSide, depth, limit, seen) {
      if (side.every((s) => s === 1)) return true;
      if (depth === limit) return false;
      const idx = [];
      side.forEach((s, i) => { if (s === boatSide) idx.push(i); });
      const combos = [[]];
      if (cap >= 1) idx.forEach((i) => combos.push([i]));
      if (cap >= 2) for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) combos.push([idx[x], idx[y]]);
      for (const c of combos) {
        const ns = side.slice();
        c.forEach((i) => { ns[i] = 1 - boatSide; });
        if (bad(ns, 1 - boatSide)) continue;
        const k = ns.join('') + (1 - boatSide) + ':' + (depth + 1);
        if (seen.has(k)) continue;
        seen.add(k);
        if (dfs(ns, 1 - boatSide, depth + 1, limit, seen)) return true;
      }
      return false;
    }
    for (let limit = 1; limit <= maxDepth; limit++) {
      if (dfs(new Array(n).fill(0), 0, 0, limit, new Set())) return limit;
    }
    return Infinity;
  }

  MA.register({
    id: 'river-crossing',
    title: 'River Crossing Planner',
    skills: ['deduction', 'strategy'],
    inspiredBy: [{ show: 'Great Escape / puzzle-room shows', game: 'Classic transport-constraint puzzles (generic)' }],
    summary: 'Ferry every item across the river in a small boat without leaving a forbidden pair alone together.',
    rules: `<p>All the lettered items start on the left bank. You are the rower: the boat needs you, and it holds you plus
      at most the shown number of items. Click an item on the boat's bank to load or unload it, then press <b>Cross</b>.</p>
      <p>Some pairs are <b>forbidden</b>: if both are on a bank <i>without the boat</i>, trouble follows, so such a crossing is refused.
      Pairs are fine while you are on their bank or while they ride together in the boat. Bring everything to the right bank.
      On <i>medium</i> and <i>hard</i> you have a limited number of crossings and the minimum is hidden.</p>
      <p><b>Technique:</b> draw the forbidden pairs as a graph. Items with many conflicts must be moved carefully; items with none
      are free helpers. When you seem stuck, the answer is usually to carry something <i>back</i>. Track the full state
      (who is where, and which bank the boat is on), and avoid repeating a state you have already been in.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level], n = cfg.n;
      const pairs = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([a, b]);
      for (let attempt = 0; attempt < 3000; attempt++) {
        const e = rng.int(cfg.edges[0], cfg.edges[1]);
        const conflicts = rng.sample(pairs, e).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
        const path = solve(n, cfg.cap, conflicts);
        if (!path || path.length < cfg.minPar || path.length > cfg.maxPar) continue;
        const solution = path.map((m) => { const r = []; for (let i = 0; i < n; i++) if (m >> i & 1) r.push(i); return r; });
        return { n, cap: cfg.cap, conflicts, par: path.length, solution, limit: cfg.slack == null ? null : path.length + cfg.slack };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      if (!Array.isArray(p.conflicts) || !p.conflicts.length) return 'no conflicts';
      if (p.solution.length !== p.par) return 'par mismatch';
      if (p.par % 2 !== 1) return 'par should be odd (boat ends on the far bank)';
      // Replay the stored solution.
      const side = new Array(p.n).fill(0);
      let boat = 0;
      for (const load of p.solution) {
        if (load.length > p.cap) return 'overloaded boat';
        for (const i of load) { if (side[i] !== boat) return 'item not on boat bank'; side[i] = 1 - boat; }
        boat = 1 - boat;
        for (const [a, b] of p.conflicts) if (side[a] === side[b] && side[a] !== boat) return 'conflict left alone';
      }
      if (!side.every((s) => s === 1)) return 'not everything crossed';
      const m = bruteMin(p.n, p.cap, p.conflicts, p.par);
      if (m !== p.par) return 'par is ' + p.par + ' but minimum is ' + m;
      if (p.limit != null && p.limit < p.par) return 'limit below par';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const side = new Array(p.n).fill(0); // 0 = left bank, 1 = right bank
      let boat = 0;
      let onBoat = [];
      let crossings = 0;
      let done = false;
      const history = [];
      const conflictText = p.conflicts.map(([a, b]) => LABELS[a] + '–' + LABELS[b]).join(', ');

      const info = el('div', { class: 'row', style: { fontWeight: 600 } });
      const forbidden = el('div', { class: 'muted' }, 'Never alone together (without the boat): ' + conflictText + '. Boat holds you + ' + p.cap + ' item' + (p.cap > 1 ? 's' : '') + '.');
      const leftBank = el('div', { class: 'row', style: { minHeight: '56px', flex: '1' } });
      const rightBank = el('div', { class: 'row', style: { minHeight: '56px', flex: '1' } });
      const boatBox = el('div', { class: 'row', style: { minHeight: '48px' } });
      const river = el('div', { class: 'row', style: { alignItems: 'center', gap: '12px', margin: '8px 0' } });
      const crossBtn = el('button', { class: 'primary', onclick: cross }, 'Cross');
      const undoBtn = el('button', { onclick: undo }, 'Undo');
      const giveUp = el('button', { onclick: () => finish(false) }, 'Give up');
      const board = el('div', { style: { display: 'flex', gap: '16px', margin: '12px 0' } },
        el('div', { style: { flex: '1' } }, el('div', { class: 'muted' }, 'Left bank'), leftBank),
        el('div', { style: { flex: '1' } }, el('div', { class: 'muted' }, 'Right bank'), rightBank));
      river.append(el('span', { class: 'muted' }, 'Boat:'), boatBox);
      root.append(info, forbidden, board, river, el('div', { class: 'row' }, crossBtn, undoBtn, giveUp));
      paint();

      function tile(i, clickable) {
        return el('div', {
          class: 'tile',
          style: { width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: 700, cursor: clickable ? 'pointer' : 'default', opacity: clickable ? 1 : 0.6 },
          onclick: clickable ? () => toggle(i) : null,
        }, LABELS[i]);
      }
      function paint() {
        info.textContent = 'Crossings: ' + crossings + (p.limit != null ? ' / ' + p.limit : '') + ' · boat is on the ' + (boat === 0 ? 'left' : 'right') + ' bank';
        for (const [box, s] of [[leftBank, 0], [rightBank, 1]]) {
          box.textContent = '';
          for (let i = 0; i < p.n; i++) if (side[i] === s && !onBoat.includes(i)) box.appendChild(tile(i, s === boat && !done));
        }
        boatBox.textContent = '';
        onBoat.forEach((i) => boatBox.appendChild(tile(i, !done)));
        if (!onBoat.length) boatBox.appendChild(el('span', { class: 'muted' }, 'rower only'));
      }
      function toggle(i) {
        if (done) return;
        const k = onBoat.indexOf(i);
        if (k >= 0) onBoat.splice(k, 1);
        else if (onBoat.length < p.cap) onBoat.push(i);
        else { ctx.setStatus('The boat is full.'); return; }
        ctx.setStatus('');
        paint();
      }
      function unsafe() {
        for (const [a, b] of p.conflicts) if (side[a] === side[b] && side[a] !== boat) return [a, b];
        return null;
      }
      function cross() {
        if (done) return;
        const load = onBoat.slice();
        load.forEach((i) => { side[i] = 1 - boat; });
        boat = 1 - boat;
        const bad = unsafe();
        if (bad) {
          boat = 1 - boat;
          load.forEach((i) => { side[i] = boat; });
          ctx.setStatus(LABELS[bad[0]] + ' and ' + LABELS[bad[1]] + ' cannot be left alone together. Crossing refused.');
          return;
        }
        history.push(load);
        crossings++;
        onBoat = [];
        ctx.setStatus('');
        paint();
        if (side.every((s) => s === 1)) finish(true);
        else if (p.limit != null && crossings >= p.limit) finish(false, true);
      }
      function undo() {
        if (done || !history.length) return;
        const load = history.pop();
        boat = 1 - boat;
        load.forEach((i) => { side[i] = boat; });
        crossings--;
        onBoat = [];
        ctx.setStatus('');
        paint();
      }
      function finish(won, outOfCrossings) {
        if (done) return;
        done = true;
        const steps = p.solution.map((l, k) => (k % 2 === 0 ? '→ ' : '← ') + (l.length ? l.map((i) => LABELS[i]).join('+') : 'alone')).join(', ');
        const score = won ? Math.max(1, 10 - 2 * (crossings - p.par)) : 0;
        const detail = (won
          ? (crossings <= p.par ? 'Optimal: ' + crossings + ' crossings.' : 'Solved in ' + crossings + ' crossings; the minimum is ' + p.par + '.')
          : (outOfCrossings ? 'Out of crossings. ' : '') + 'Minimum is ' + p.par + ' crossings.') + ' One optimal plan: ' + steps + '.';
        paint();
        ctx.report({ solved: won, score, detail });
      }
    },
  });
})();
