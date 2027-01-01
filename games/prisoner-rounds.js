/* Trust Rounds: repeated cooperate/betray rounds against an AI with a rule-based strategy; reach the target total.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // Payoff to (me, them) by [myMove][theirMove]; move 0 = share, 1 = betray.
  const PAY = [[[3, 3], [0, 5]], [[5, 0], [1, 1]]];

  // Each strategy decides the AI's move from both histories (arrays of 0/1) and the round index.
  const STRATS = {
    share: { name: 'Always Share', text: 'shares every round', move: () => 0 },
    betray: { name: 'Always Betray', text: 'betrays every round', move: () => 1 },
    mirror: { name: 'Mirror', text: 'shares first, then copies your previous move', move: (me, ai, i) => (i ? me[i - 1] : 0) },
    wary: { name: 'Wary Mirror', text: 'betrays first, then copies your previous move', move: (me, ai, i) => (i ? me[i - 1] : 1) },
    grudge: { name: 'Grudge', text: 'shares until you betray once, then betrays for ever', move: (me) => (me.indexOf(1) >= 0 ? 1 : 0) },
    patient: { name: 'Patient Mirror', text: 'betrays only after you betrayed twice in a row', move: (me, ai, i) => (i >= 2 && me[i - 1] === 1 && me[i - 2] === 1 ? 1 : 0) },
    shift: { name: 'Win-Stay', text: 'repeats its last move if it scored 3 or 5, otherwise switches (starts with share)',
      move: (me, ai, i) => (i === 0 ? 0 : (PAY[me[i - 1]][ai[i - 1]][1] >= 3 ? ai[i - 1] : 1 - ai[i - 1])) },
    swing: { name: 'Swing', text: 'alternates share, betray, share, betray...', move: (me, ai, i) => i % 2 },
  };
  const KEYS = Object.keys(STRATS);

  const CFG = {
    easy: { rounds: 8, cands: 1, slack: 0 },
    medium: { rounds: 10, cands: 3, slack: 3 },
    hard: { rounds: 10, cands: 5, slack: 5 },
  };

  // Play a full sequence of the player's moves (array of 0/1) against a strategy; returns the player's total and the AI's moves.
  function play(key, seq) {
    const ai = [];
    let total = 0;
    for (let i = 0; i < seq.length; i++) {
      const a = STRATS[key].move(seq.slice(0, i), ai, i);
      ai.push(a);
      total += PAY[seq[i]][a][0];
    }
    return { total, ai };
  }

  function bestSeq(key, rounds) {
    let best = -1, bs = null;
    for (let m = 0; m < (1 << rounds); m++) {
      const seq = [];
      for (let i = 0; i < rounds; i++) seq.push((m >> i) & 1);
      const t = play(key, seq).total;
      if (t > best) { best = t; bs = seq; }
    }
    return { total: best, seq: bs };
  }

  MA.register({
    id: 'prisoner-rounds',
    title: 'Trust Rounds',
    skills: ['strategy', 'probability'],
    inspiredBy: [{ show: 'The Genius', game: 'Cooperate-or-betray negotiation matches' }],
    summary: 'Share or betray over repeated rounds against an AI with a hidden habit. Work out its rule and exploit it.',
    rules: `<p>Each round you and the AI secretly choose <b>Share</b> or <b>Betray</b>. Both share: <b>3 points each</b>. Both betray: <b>1 each</b>.
      One betrays a sharer: the betrayer gets <b>5</b>, the sharer <b>0</b>. The number of rounds is fixed and shown. Reach the <b>target total</b>,
      which is close to the best any sequence of choices could score against this AI.</p>
      <p><b>Easy:</b> the AI's rule is told to you. <b>Medium:</b> it is one of three listed rules. <b>Hard:</b> one of five; the target leaves only a little
      room for experimenting. The AI never sees the future and only reacts to what has already happened.</p>
      <p><b>Technique:</b> a rule that punishes betrayal makes steady sharing worth more than a single 5. Exploit rules that forgive, and betray
      on the last round where nothing can be punished. Early moves are also questions: pick the move whose answer separates the remaining candidates.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const cands = rng.sample(KEYS, cfg.cands);
        const key = rng.pick(cands);
        const best = bestSeq(key, cfg.rounds);
        // a real decision must exist: beat both constant strategies clearly
        const allS = play(key, new Array(cfg.rounds).fill(0)).total;
        const allB = play(key, new Array(cfg.rounds).fill(1)).total;
        if (best.total < Math.max(allS, allB) + 3) continue;
        return { rounds: cfg.rounds, strat: key, cands, opt: best.total, target: best.total - cfg.slack, bestSeq: best.seq };
      }
      throw new Error('could not generate');
    },

    validate(p) {
      if (!STRATS[p.strat] || p.cands.indexOf(p.strat) < 0) return 'strategy not among candidates';
      if (new Set(p.cands).size !== p.cands.length) return 'duplicate candidates';
      // independent recursive search over the player's moves
      const rec = (me, ai) => {
        const i = me.length;
        if (i === p.rounds) return 0;
        const a = STRATS[p.strat].move(me, ai, i);
        let b = -1;
        for (let m = 0; m < 2; m++) b = Math.max(b, PAY[m][a][0] + rec(me.concat(m), ai.concat(a)));
        return b;
      };
      const opt = rec([], []);
      if (opt !== p.opt) return 'optimum mismatch ' + opt + ' vs ' + p.opt;
      if (play(p.strat, p.bestSeq).total !== p.opt) return 'stored sequence does not reach optimum';
      if (p.target > p.opt || p.target < 1) return 'bad target';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const me = [], ai = [];
      let total = 0, done = false;
      const log = el('div', { class: 'log', style: { minHeight: '80px', width: '100%' } });
      const score = el('b');
      const label = (m) => (m ? 'Betray' : 'Share');
      const showScore = () => { score.textContent = total + ' / ' + p.target + '   (round ' + Math.min(me.length + 1, p.rounds) + ' of ' + p.rounds + ')'; };

      const list = el('ul', { style: { margin: '6px 0' } },
        p.cands.map((k) => el('li', null, el('b', null, STRATS[k].name), ': the AI ' + STRATS[k].text + '.')));
      const head = el('div', null, el('div', { class: 'muted' }, p.cands.length === 1 ? 'The AI’s rule:' : 'The AI follows exactly one of these rules:'), list);

      function choose(m) {
        if (done) return;
        const a = STRATS[p.strat].move(me, ai, me.length);
        me.push(m);
        ai.push(a);
        const gain = PAY[m][a][0];
        total += gain;
        log.appendChild(el('div', { class: gain >= 3 ? 'good' : gain === 0 ? 'bad' : 'muted' },
          'Round ' + me.length + ':  you ' + label(m) + ', AI ' + label(a) + '  → +' + gain + ' (AI +' + PAY[m][a][1] + ')'));
        log.scrollTop = log.scrollHeight;
        showScore();
        if (me.length === p.rounds) {
          done = true;
          btns.forEach((b) => { b.disabled = true; });
          const solved = total >= p.target;
          ctx.report({
            solved, score: total,
            detail: 'You scored <b>' + total + '</b>; the target was <b>' + p.target + '</b> and the best possible was <b>' + p.opt + '</b>. The AI was <b>' +
              STRATS[p.strat].name + '</b> (' + STRATS[p.strat].text + '). Best play: <b>' + p.bestSeq.map(label).join(', ') + '</b>.',
          });
        } else ctx.setStatus('Choose for round ' + (me.length + 1) + '.');
      }

      const btns = [
        el('button', { class: 'primary', onclick: () => choose(0) }, 'Share'),
        el('button', { onclick: () => choose(1) }, 'Betray'),
      ];
      root.append(head, el('div', { class: 'row' }, el('span', null, 'Total / target: '), score),
        el('div', { class: 'row', style: { margin: '10px 0' } }, btns), log);
      showScore();
      ctx.setStatus('Choose for round 1.');
    },
  });
})();
