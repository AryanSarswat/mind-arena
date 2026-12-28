/* Counter Hand: card duel against an AI whose play order follows a stated rule; order your cards to win the most rounds.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // rule 'fixed': the AI's whole order is shown. 'above': it answers with the smallest card above your last one (wrapping).
  // 'mirror': it answers with the card closest to the mirror image (n+1-x) of your last card, ties to the lower card.
  const CFG = {
    easy: { n: 6, rule: 'fixed' },
    medium: { n: 6, rule: 'above' },
    hard: { n: 7, rule: 'mirror' },
  };

  function aiPick(rule, remaining, last, n) {
    if (rule === 'above') {
      const up = remaining.filter((c) => c > last);
      return up.length ? Math.min.apply(null, up) : Math.min.apply(null, remaining);
    }
    const target = n + 1 - last;
    let best = remaining[0];
    for (const c of remaining) {
      const d = Math.abs(c - target), bd = Math.abs(best - target);
      if (d < bd || (d === bd && c < best)) best = c;
    }
    return best;
  }

  // Play a full order of the player's cards; returns the AI's cards and the number of rounds the player won.
  function simulate(p, order) {
    const rem = Array.from({ length: p.n }, (_, i) => i + 1);
    const ai = [];
    let wins = 0;
    for (let i = 0; i < order.length; i++) {
      let c;
      if (p.rule === 'fixed') c = p.seq[i];
      else if (i === 0) c = p.open;
      else c = aiPick(p.rule, rem, order[i - 1], p.n);
      rem.splice(rem.indexOf(c), 1);
      ai.push(c);
      if (order[i] > c) wins++;
    }
    return { ai, wins };
  }

  function bestOrder(p) {
    let best = -1, bestO = null;
    const rec = (order, left) => {
      if (!left.length) {
        const w = simulate(p, order).wins;
        if (w > best) { best = w; bestO = order.slice(); }
        return;
      }
      for (let i = 0; i < left.length; i++) {
        order.push(left[i]);
        rec(order, left.slice(0, i).concat(left.slice(i + 1)));
        order.pop();
      }
    };
    rec([], Array.from({ length: p.n }, (_, i) => i + 1));
    return { wins: best, order: bestO };
  }

  MA.register({
    id: 'counter-hand',
    title: 'Counter Hand',
    skills: ['strategy', 'deduction'],
    inspiredBy: [{ show: 'The Genius', game: '1,2,3 Game (S1, card duel)' }],
    summary: 'Both hands hold the cards 1 to n. Order yours to beat an AI whose plays follow a rule you can predict.',
    rules: `<p>You and the AI each hold one card of every value from 1 to n. Over n rounds you each play one card; the <b>higher card wins the round</b>
      (equal cards are a draw and score nothing). Every card is used exactly once. Reach the <b>target number of wins</b>, which equals the best any order can achieve.</p>
      <p><b>Easy:</b> the AI's full order is shown. <b>Medium:</b> the AI opens with the shown card, then always answers with the smallest card it still has that is
      <i>above</i> the card you just played (or its smallest card if none is). <b>Hard:</b> it opens with the shown card, then answers with its card closest to the
      <i>mirror</i> of yours (n+1 minus your card; the lower card on a tie). Its cards are revealed as it plays them.</p>
      <p><b>Technique:</b> a card only matters relative to what it faces. Spend your weakest cards on rounds you cannot win and just-big-enough cards on the rest.
      Against a reactive AI, work out what each of your plays makes it do next and plan a chain of replies, checking the end of the chain first.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const n = cfg.n;
      const all = Array.from({ length: n }, (_, i) => i + 1);
      let fallback = null;
      for (let attempt = 0; attempt < 300; attempt++) {
        const p = { n, rule: cfg.rule };
        if (cfg.rule === 'fixed') p.seq = rng.shuffle(all);
        else p.open = rng.int(1, n);
        const best = bestOrder(p);
        p.target = best.wins;
        p.bestOrder = best.order;
        const asc = simulate(p, all).wins;
        const desc = simulate(p, all.slice().reverse()).wins;
        if (best.wins >= Math.ceil(n * 0.6) && best.wins < n && asc < best.wins && desc < best.wins) return p;
        if (!fallback && best.wins > asc && best.wins > desc && best.wins >= 3) fallback = p;
      }
      if (fallback) return fallback;
      throw new Error('could not generate');
    },

    validate(p) {
      if (p.rule === 'fixed') {
        if (!p.seq || p.seq.slice().sort((a, b) => a - b).join() !== Array.from({ length: p.n }, (_, i) => i + 1).join()) return 'bad AI sequence';
      } else if (!(p.open >= 1 && p.open <= p.n)) return 'bad opening card';
      // independent search: recursive over remaining cards, tracking the AI's remaining cards and the player's last card
      const rec = (mine, theirs, last, first) => {
        if (!mine.length) return 0;
        let best = -1;
        const step = p.n - mine.length;
        for (let i = 0; i < mine.length; i++) {
          const c = p.rule === 'fixed' ? p.seq[step] : first ? p.open : aiPick(p.rule, theirs, last, p.n);
          const m2 = mine.slice(0, i).concat(mine.slice(i + 1));
          const t2 = theirs.filter((x) => x !== c);
          best = Math.max(best, (mine[i] > c ? 1 : 0) + rec(m2, t2, mine[i], false));
        }
        return best;
      };
      const all = Array.from({ length: p.n }, (_, i) => i + 1);
      const opt = rec(all, all, 0, true);
      if (opt !== p.target) return 'target mismatch ' + opt + ' vs ' + p.target;
      if (simulate(p, p.bestOrder).wins !== p.target) return 'stored order does not reach target';
      if (p.target >= p.n) return 'trivial: win every round';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const order = [], aiCards = [];
      let wins = 0, done = false;
      const rem = Array.from({ length: p.n }, (_, i) => i + 1);
      const log = el('div', { class: 'log', style: { minHeight: '60px', width: '100%' } });
      const score = el('b');
      const hand = [];
      const info = el('div', { class: 'row' });

      const nextAi = () => {
        const i = order.length;
        if (p.rule === 'fixed') return p.seq[i];
        if (i === 0) return p.open;
        return aiPick(p.rule, rem, order[i - 1], p.n);
      };
      const showScore = () => { score.textContent = wins + ' / ' + p.target + ' (round ' + Math.min(order.length + 1, p.n) + ' of ' + p.n + ')'; };
      const showInfo = () => {
        info.innerHTML = '';
        if (done) return;
        if (p.rule === 'fixed') {
          info.append(el('span', null, 'AI order: '), ...p.seq.map((c, i) => el('span', { class: 'badge', style: { opacity: i < order.length ? '0.4' : '1' } }, String(c))));
        } else if (order.length === 0) {
          info.append(el('span', null, 'AI opens with '), el('span', { class: 'badge' }, String(p.open)));
        } else {
          info.append(el('span', { class: 'muted' }, 'AI cards left: ' + rem.slice().sort((a, b) => a - b).join(' ')));
        }
      };

      function play(c, tile) {
        if (done || tile.dataset.used) return;
        const a = nextAi();
        rem.splice(rem.indexOf(a), 1);
        aiCards.push(a);
        order.push(c);
        tile.dataset.used = '1';
        tile.style.opacity = '0.25';
        tile.style.cursor = 'default';
        const won = c > a;
        if (won) wins++;
        log.appendChild(el('div', { class: won ? 'good' : c === a ? 'muted' : 'bad' },
          'Round ' + order.length + ':  you ' + c + '  vs  AI ' + a + '  → ' + (won ? 'win' : c === a ? 'draw' : 'loss')));
        log.scrollTop = log.scrollHeight;
        showScore();
        if (order.length === p.n) {
          done = true;
          const solved = wins >= p.target;
          ctx.report({
            solved, score: solved ? p.n : wins,
            detail: 'You won <b>' + wins + '</b> of ' + p.n + ' rounds; the best possible is <b>' + p.target + '</b>. Playing <b>' + p.bestOrder.join(', ') +
              '</b> against this AI gets that (it would answer ' + simulate(p, p.bestOrder).ai.join(', ') + ').',
          });
        } else ctx.setStatus('Pick your card for round ' + (order.length + 1) + '.');
        showInfo();
      }

      const board = el('div', { class: 'row', style: { margin: '10px 0' } },
        rem.map((c) => {
          const t = el('div', { class: 'tile', style: { padding: '10px 16px', fontSize: '22px', fontWeight: 700, textAlign: 'center', minWidth: '48px' } }, String(c));
          t.onclick = () => play(c, t);
          hand.push(t);
          return t;
        }));
      root.append(el('div', { class: 'row' }, el('span', null, 'Wins / target: '), score), info,
        el('div', { class: 'muted', style: { margin: '8px 0 0' } }, 'Your hand (click a card to play it):'), board, log);
      showScore();
      showInfo();
      ctx.setStatus('Pick your card for round 1.');
    },
  });
})();
