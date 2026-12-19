/* Forehead Card Odds: you can see the opponent's card but not your own; work out the odds and call or fold.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // ranks: deck ranks 1..ranks; copies: copies of each rank; seen: discarded cards shown face up;
  // hands: decisions per puzzle; margin: min |EV| / (win + cost) so no decision is a coin flip; showPool: list unseen cards.
  const CFG = {
    easy: { ranks: 10, copies: 1, seen: 3, hands: 4, margin: 0.2, showPool: true },
    medium: { ranks: 13, copies: 2, seen: 8, hands: 5, margin: 0.1, showPool: false },
    hard: { ranks: 13, copies: 4, seen: 16, hands: 6, margin: 0.04, showPool: false },
  };

  // Pool = unseen cards that could be on your forehead. Twice-the-expected-wins in integers (ties count half).
  function analyse(h) {
    const counts = {};
    for (let r = 1; r <= h.ranks; r++) counts[r] = h.copies;
    h.seen.forEach((r) => { counts[r]--; });
    counts[h.opp]--;
    let total = 0, wins = 0, ties = 0;
    for (let r = 1; r <= h.ranks; r++) {
      const c = counts[r];
      if (c < 0) return null;
      total += c;
      if (r > h.opp) wins += c; else if (r === h.opp) ties += c;
    }
    const w2 = 2 * wins + ties;
    const ev2 = w2 * h.win - (2 * total - w2) * h.cost; // EV of calling, times 2*total
    return { total, wins, ties, counts, w2, ev2, ev: total ? ev2 / (2 * total) : 0 };
  }

  function makeHand(rng, cfg) {
    for (let tries = 0; tries < 500; tries++) {
      const deck = [];
      for (let r = 1; r <= cfg.ranks; r++) for (let c = 0; c < cfg.copies; c++) deck.push(r);
      const sh = rng.shuffle(deck);
      const seen = sh.slice(0, cfg.seen).sort((a, b) => a - b);
      const opp = sh[cfg.seen];
      const cost = rng.int(1, 4), win = rng.int(1, 6);
      const h = { ranks: cfg.ranks, copies: cfg.copies, seen, opp, cost, win };
      const a = analyse(h);
      if (!a || a.total < 2) continue;
      if (Math.abs(a.ev) / (win + cost) < cfg.margin) continue;
      h.mine = sh[cfg.seen + 1 + rng.int(0, a.total - 1)] || sh[cfg.seen + 1]; // your actual card (drawn from the pool)
      h.call = a.ev > 0;
      return h;
    }
    throw new Error('could not build a hand');
  }

  MA.register({
    id: 'forehead-odds',
    title: 'Forehead Card Odds',
    skills: ['probability', 'strategy'],
    inspiredBy: [{ show: 'The Genius', game: 'Indian Poker (death match)' }],
    summary: 'Your card is on your forehead: you see only theirs. Count the unseen cards, price the bet, then call or fold.',
    rules: `<p>Each hand, you and a rival hold one card each, face out on your foreheads. You see the <b>rival's card</b> and a few <b>discarded cards</b>,
      but never your own. Your card is one of the cards that are still unseen (the deck minus discards minus the rival's card), all equally likely.</p>
      <p>Calling costs you <b>risk</b> chips. If your card is higher you win <b>prize</b> chips; if it is lower you lose the risk; a tie returns
      your stake (it counts as half a win). Folding is free. Pick <b>Call</b> or <b>Fold</b> for every hand. Reveal comes after you choose.</p>
      <p>You succeed if you make the better-expected-value choice on every hand, allowing one slip on medium and hard.</p>
      <p><b>Technique:</b> count the unseen cards that beat the rival's card (add half the ties), divide by all unseen cards, and call only when
      p × prize is greater than (1 − p) × risk, i.e. when p exceeds risk ÷ (risk + prize). Update the count for every discard, because
      removing high cards makes your card weaker on average.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const hands = [];
      for (let i = 0; i < cfg.hands; i++) hands.push(makeHand(rng, cfg));
      return { hands, showPool: cfg.showPool, allowed: level === 'easy' ? 0 : 1 };
    },

    validate(p) {
      if (!Array.isArray(p.hands) || !p.hands.length) return 'no hands';
      for (const h of p.hands) {
        const a = analyse(h);
        if (!a || a.total < 2) return 'bad pool';
        if (a.ev === 0) return 'zero-EV decision';
        if ((a.ev > 0) !== h.call) return 'answer mismatch';
        if (h.mine < 1 || h.mine > h.ranks || a.counts[h.mine] < 1) return 'own card not in pool';
      }
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let idx = 0, misses = 0, done = false;
      const board = el('div');
      const log = el('div', { class: 'log', style: { minHeight: '50px', marginTop: '10px' } });
      const card = (r, extra) => el('div', { class: 'tile', style: Object.assign({ width: '40px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }, extra || {}) }, String(r));
      const frac = (a) => a.wins + (a.ties ? ' (+' + a.ties + ' tied)' : '') + ' of ' + a.total;

      function show() {
        const h = p.hands[idx];
        board.textContent = '';
        board.append(
          el('div', { class: 'muted' }, 'Hand ' + (idx + 1) + ' of ' + p.hands.length + ' · mistakes ' + misses + (p.allowed ? ' (allowed ' + p.allowed + ')' : '')),
          el('div', { class: 'row', style: { alignItems: 'center', gap: '12px', margin: '8px 0' } },
            el('span', null, "Rival's card:"), card(h.opp, { width: '56px', height: '72px', fontSize: '26px' }),
            el('span', null, 'Yours:'), card('?', { width: '56px', height: '72px', fontSize: '26px' })),
          el('div', null, 'Discarded (face up): '),
          el('div', { class: 'row' }, ...h.seen.map((r) => card(r))),
          el('div', { style: { margin: '8px 0' } }, 'Call risks ', el('b', null, h.cost), ' chip(s) to win ', el('b', null, h.win), '. Fold is free.'));
        if (p.showPool) {
          const a = analyse(h);
          const pool = [];
          for (let r = 1; r <= h.ranks; r++) for (let c = 0; c < a.counts[r]; c++) pool.push(card(r));
          board.append(el('div', null, 'Unseen cards (your card is one of these):'), el('div', { class: 'row' }, ...pool));
        } else {
          board.append(el('div', { class: 'muted' }, 'Ranks run 1–' + h.ranks + ', ' + h.copies + ' cop' + (h.copies === 1 ? 'y' : 'ies') + ' of each.'));
        }
        board.append(el('div', { class: 'row', style: { margin: '10px 0' } },
          el('button', { class: 'primary', onclick: () => choose(true) }, 'Call'),
          el('button', { onclick: () => choose(false) }, 'Fold')));
      }

      function choose(call) {
        if (done) return;
        const h = p.hands[idx], a = analyse(h);
        const ok = call === h.call;
        if (!ok) misses++;
        const out = h.mine > h.opp ? 'you win' : h.mine < h.opp ? 'you lose' : 'tie';
        log.appendChild(el('div', null,
          '#' + (idx + 1) + ' ' + (ok ? '✔' : '✘') + ' you ' + (call ? 'called' : 'folded') + '. Beating cards: ' + frac(a) +
          ', EV of calling ' + a.ev.toFixed(2) + ' → best: ' + (h.call ? 'call' : 'fold') + '. Your card was ' + h.mine + ' (' + out + ').'));
        idx++;
        if (idx < p.hands.length) { show(); return; }
        done = true;
        board.textContent = '';
        const solved = misses <= p.allowed;
        ctx.report({
          solved, score: Math.max(0, p.hands.length - misses),
          detail: 'You made ' + (p.hands.length - misses) + ' of ' + p.hands.length + ' best decisions. A hand is worth calling only when ' +
            'P(win) exceeds risk ÷ (risk + prize); luck in the reveal does not matter, only the odds.',
        });
      }
      root.append(board, log);
      show();
    },
  });
})();
