/* Take or Wait: cards are revealed one at a time from a known deck; keep the current card or pay to see the next.
 * An optimal-stopping puzzle. See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // size: cards in the deck; max: top value; offers: cards you may be shown; fee: cost of each pass;
  // margin: min gap between a card and the value of waiting, so no decision is a coin flip;
  // showLeft: list the unseen cards; allowed: slips tolerated.
  const CFG = {
    easy: { size: 8, max: 10, offers: 3, fee: 0, margin: 0.5, showLeft: true, allowed: 0 },
    medium: { size: 10, max: 15, offers: 5, fee: 0, margin: 0.3, showLeft: true, allowed: 0 },
    hard: { size: 12, max: 20, offers: 6, fee: 1, margin: 0.15, showLeft: false, allowed: 1 },
  };

  // Memoised expected payoff of "about to be shown a card from `left` (sorted array) with `n` offers remaining".
  function makeSolver(fee) {
    const memo = {};
    function W(left, n) {
      const key = n + ':' + left.join(',');
      if (memo[key] !== undefined) return memo[key];
      let sum = 0;
      for (let i = 0; i < left.length; i++) {
        const rest = left.slice(0, i).concat(left.slice(i + 1));
        sum += n === 1 ? left[i] : Math.max(left[i], W(rest, n - 1) - fee);
      }
      return (memo[key] = sum / left.length);
    }
    return W;
  }

  // Independent brute-force version (no memo) used by validate().
  function brute(left, n, fee) {
    let sum = 0;
    for (let i = 0; i < left.length; i++) {
      const rest = left.slice(0, i).concat(left.slice(i + 1));
      sum += n === 1 ? left[i] : Math.max(left[i], brute(rest, n - 1, fee) - fee);
    }
    return sum / left.length;
  }

  // For each offer t: value of waiting (null on the last offer, where you must keep the card).
  function plan(deck, order, fee, solver) {
    const left = deck.slice();
    const cont = [];
    order.forEach((v, t) => {
      left.splice(left.indexOf(v), 1);
      const sorted = left.slice().sort((a, b) => a - b);
      cont.push(t === order.length - 1 ? null : solver(sorted, order.length - 1 - t) - fee);
    });
    return cont;
  }

  MA.register({
    id: 'open-pass',
    title: 'Take or Wait',
    skills: ['probability', 'mental-math'],
    inspiredBy: [{ show: 'The Genius', game: 'Open, Pass (S1)' }],
    summary: 'Cards come out one at a time from a known deck. Keep this one, or pay to see the next? Work out what waiting is worth.',
    rules: `<p>A deck of numbered cards is shuffled. You are shown cards <b>one at a time</b>. When a card appears you either
      <b>Keep</b> it (the round ends and its number is your score) or <b>Pass</b> to see the next card. Some levels charge a <b>fee</b> for each pass.
      You may be shown only a limited number of cards: on the last one you must keep it.</p>
      <p>You never see future cards, but you know exactly which cards were in the deck. Each decision is graded against the choice with
      the better <b>expected</b> score, so a lucky or unlucky reveal never counts against you. You succeed with no wrong decisions
      (one slip is allowed on hard).</p>
      <p><b>Technique:</b> work backwards. With one card left to see, waiting is worth the average of the unseen cards. With two left, keep the
      current card only if it beats that average (minus any fee), and the value of waiting is the average of max(card, next average).
      Compare the card in front of you with the value of waiting, and remember that every card shown removes itself from the average.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const solver = makeSolver(cfg.fee);
      for (let tries = 0; tries < 2000; tries++) {
        const deck = [];
        for (let i = 0; i < cfg.size; i++) deck.push(rng.int(1, cfg.max));
        deck.sort((a, b) => a - b);
        if (deck[0] === deck[deck.length - 1]) continue;
        const order = rng.shuffle(deck).slice(0, cfg.offers);
        const cont = plan(deck, order, cfg.fee, solver);
        let ok = true;
        for (let t = 0; t < cont.length - 1; t++) if (Math.abs(order[t] - cont[t]) < cfg.margin) ok = false;
        if (!ok) continue;
        // Want a real decision: at least one early card to keep and one to pass, judged over the offered sequence.
        const keeps = cont.slice(0, -1).filter((c, t) => order[t] > c).length;
        if (keeps === 0 || keeps === cont.length - 1) continue;
        return { deck, order, fee: cfg.fee, cont, showLeft: cfg.showLeft, allowed: cfg.allowed, margin: cfg.margin };
      }
      throw new Error('could not build a round');
    },

    validate(p) {
      if (!p.deck.length || p.order.length < 2 || p.order.length > p.deck.length) return 'bad sizes';
      const left = p.deck.slice();
      for (let t = 0; t < p.order.length; t++) {
        const i = left.indexOf(p.order[t]);
        if (i < 0) return 'offer ' + t + ' not in deck';
        left.splice(i, 1);
        if (t === p.order.length - 1) { if (p.cont[t] !== null) return 'last offer must be forced'; continue; }
        const c = brute(left, p.order.length - 1 - t, p.fee) - p.fee;
        if (Math.abs(c - p.cont[t]) > 1e-9) return 'waiting value mismatch at offer ' + t;
        if (Math.abs(p.order[t] - c) < p.margin) return 'near-tie at offer ' + t;
      }
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let t = 0, misses = 0, done = false;
      const seen = [];
      const board = el('div');
      const log = el('div', { class: 'log', style: { minHeight: '50px', marginTop: '10px' } });
      const card = (r, big) => el('div', { class: 'tile', style: { width: big ? '64px' : '38px', height: big ? '84px' : '50px', fontSize: big ? '28px' : '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 } }, String(r));
      const total = p.order.length;

      function show() {
        board.textContent = '';
        board.append(
          el('div', { class: 'muted' }, 'Offer ' + (t + 1) + ' of ' + total + (p.fee ? ' · each pass costs ' + p.fee : ' · passing is free') + ' · wrong calls ' + misses + (p.allowed ? ' (allowed ' + p.allowed + ')' : '')),
          el('div', { class: 'row', style: { margin: '10px 0', alignItems: 'center', gap: '12px' } }, el('span', null, 'Current card:'), card(p.order[t], true)),
          el('div', null, 'Full deck (' + p.deck.length + ' cards):'),
          el('div', { class: 'row' }, ...p.deck.map((r) => card(r))));
        if (seen.length) board.append(el('div', { class: 'muted', style: { marginTop: '6px' } }, 'Already shown: ' + seen.join(', ')));
        if (p.showLeft) {
          const left = p.deck.slice();
          seen.concat([p.order[t]]).forEach((v) => left.splice(left.indexOf(v), 1));
          board.append(el('div', { style: { marginTop: '6px' } }, 'Still unseen (future cards come from these):'),
            el('div', { class: 'row' }, ...left.map((r) => card(r))));
        }
        const last = t === total - 1;
        board.append(el('div', { class: 'row', style: { margin: '10px 0' } },
          el('button', { class: 'primary', onclick: () => choose(true) }, 'Keep ' + p.order[t]),
          last ? el('span', { class: 'muted' }, 'Last offer: you must keep it.') : el('button', { onclick: () => choose(false) }, 'Pass')));
      }

      function finish(score, solved) {
        done = true;
        board.textContent = '';
        ctx.report({
          solved, score,
          detail: 'You kept ' + score + '. Offers were ' + p.order.join(', ') + '. Waiting values: ' +
            p.cont.map((c, i) => (c === null ? 'forced' : c.toFixed(2) + ' vs card ' + p.order[i])).join('; ') +
            '. Keep a card only when it beats the average value of waiting (after fees); luck in later cards is irrelevant to the grade.',
        });
      }

      function choose(keep) {
        if (done) return;
        const v = p.order[t];
        const c = p.cont[t];
        const best = c === null ? true : v > c;
        const ok = keep === best;
        if (!ok) misses++;
        log.appendChild(el('div', null, '#' + (t + 1) + ' ' + (ok ? '✔' : '✘') + ' ' + (keep ? 'kept ' : 'passed on ') + v +
          (c === null ? ' (forced).' : '. Waiting is worth ' + c.toFixed(2) + ' → best: ' + (best ? 'keep' : 'pass') + '.')));
        if (keep || t === total - 1) {
          finish(Math.max(0, v - p.fee * t), misses <= p.allowed);
          return;
        }
        seen.push(v);
        t++;
        show();
      }
      root.append(board, log);
      show();
    },
  });
})();
