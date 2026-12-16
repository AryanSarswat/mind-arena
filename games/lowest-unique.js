/* Lowest Unique Bid: pick a number each round; the lowest number nobody else picked wins. Opponents are bots with fixed habits.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // easy: habits are described; medium: described vaguely; hard: hidden, infer them from past rounds.
  const CFG = {
    easy: { bots: 4, max: 6, rounds: 5, reveal: 'full', minBest: 0.3 },
    medium: { bots: 5, max: 7, rounds: 6, reveal: 'vague', minBest: 0.2 },
    hard: { bots: 6, max: 8, rounds: 8, reveal: 'none', minBest: 0.15 },
  };

  // Habit generators return integer weights over numbers 1..M plus a description.
  function makeBot(rng, M) {
    const kind = rng.pick(['fixed', 'range', 'low', 'centre', 'range', 'centre']);
    const w = Array(M).fill(0);
    if (kind === 'fixed') {
      const k = rng.int(1, Math.min(M, 4));
      w[k - 1] = 1;
      return { w, full: 'always picks ' + k, vague: 'is very stubborn' };
    }
    if (kind === 'range') {
      const lo = rng.int(1, M - 2), hi = rng.int(lo + 1, Math.min(M, lo + 4));
      for (let i = lo; i <= hi; i++) w[i - 1] = 1;
      return { w, full: 'picks evenly from ' + lo + ' to ' + hi, vague: 'sticks to a band of numbers' };
    }
    if (kind === 'low') {
      for (let i = 1; i <= M; i++) w[i - 1] = M - i + 1;
      return { w, full: 'likes small numbers (1 is most likely, then 2, ...)', vague: 'leans toward small numbers' };
    }
    const c = rng.int(2, M - 1);
    for (let i = 1; i <= M; i++) w[i - 1] = Math.max(0, 3 - Math.abs(i - c));
    return { w, full: 'clusters around ' + c + ' (' + c + ' most likely, neighbours less)', vague: 'clusters near one favourite number' };
  }

  const norm = (w) => { const s = w.reduce((a, b) => a + b, 0); return w.map((x) => x / s); };

  // Exact win chance of each number x (1..M) for the player, via DP over bots.
  // State: per-number bot count capped at 2, encoded base 3.
  function winChances(probs, M) {
    let cur = new Map([[0, 1]]);
    const pow3 = Array.from({ length: M }, (_, i) => Math.pow(3, i));
    for (const pr of probs) {
      const nxt = new Map();
      for (const [state, pS] of cur) {
        for (let n = 0; n < M; n++) {
          if (!pr[n]) continue;
          const digit = Math.floor(state / pow3[n]) % 3;
          const ns = digit === 2 ? state : state + pow3[n];
          nxt.set(ns, (nxt.get(ns) || 0) + pS * pr[n]);
        }
      }
      cur = nxt;
    }
    const win = Array(M).fill(0);
    for (const [state, pS] of cur) {
      const d = Array.from({ length: M }, (_, i) => Math.floor(state / pow3[i]) % 3);
      let blocked = false;
      for (let x = 0; x < M; x++) {
        // number x is a winning pick if no bot has it and no lower number is held by exactly one bot
        if (d[x] === 0 && !blocked) win[x] += pS;
        if (d[x] === 1) blocked = true;
      }
    }
    return win;
  }

  // Independent brute force over all bot outcomes (small cases only).
  function winChancesBrute(probs, M) {
    const win = Array(M).fill(0);
    const picks = [];
    (function rec(i, p) {
      if (p === 0) return;
      if (i === probs.length) {
        const cnt = Array(M).fill(0);
        picks.forEach((x) => cnt[x]++);
        let lowestUnique = -1;
        for (let x = 0; x < M; x++) if (cnt[x] === 1) { lowestUnique = x; break; }
        for (let x = 0; x < M; x++) {
          if (cnt[x] === 0 && (lowestUnique < 0 || x < lowestUnique)) win[x] += p;
        }
        return;
      }
      for (let n = 0; n < M; n++) { picks.push(n); rec(i + 1, p * probs[i][n]); picks.pop(); }
    })(0, 1);
    return win;
  }

  function roundOutcome(picks, mine) {
    const all = picks.concat([mine]);
    const cnt = {};
    all.forEach((x) => { cnt[x] = (cnt[x] || 0) + 1; });
    const uniq = Object.keys(cnt).map(Number).filter((x) => cnt[x] === 1).sort((a, b) => a - b);
    return uniq.length ? uniq[0] : null; // winning number, or null if nobody won
  }

  MA.register({
    id: 'lowest-unique',
    title: 'Lowest Unique Bid',
    skills: ['strategy', 'probability'],
    inspiredBy: [{ show: 'The Genius', game: 'Unique-number minority games (various seasons)' }],
    summary: 'Pick a number each round: the lowest number nobody else chose wins. Read the bots\' habits and out-think them.',
    rules: `<p>Each round you and several bots secretly pick a whole number from <b>1</b> to the maximum. The winner is whoever holds the
      <b>lowest number that only one player picked</b>. If no number is unique, nobody wins.</p>
      <p>Each bot has a fixed habit (a favourite number, a band it sticks to, a lean toward low numbers...). On easy the habits are listed, on medium only
      hinted at, and on hard hidden: after each round every pick is revealed so you can work them out. Bots do not react to you.
      You are graded on the <b>quality of your choices</b> (your exact winning chance each round compared with the best possible), not on luck.</p>
      <p><b>Technique:</b> a number only wins if no bot picks it <i>and</i> no lower number is held by exactly one bot. Crowded low numbers are poison
      (two bots cancel each other), a lone bot on a number blocks everything above it, and numbers nobody ever picks are safe but too high.
      Estimate each number's chance of being empty and of being "blocked" below, then take the best product, which is rarely 1.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const M = cfg.max;
      for (let attempt = 0; attempt < 400; attempt++) {
        const bots = [];
        for (let i = 0; i < cfg.bots; i++) bots.push(makeBot(rng, M));
        const probs = bots.map((b) => norm(b.w));
        const win = winChances(probs, M);
        const order = win.map((v, i) => i).sort((a, b) => win[b] - win[a]);
        const best = order[0], second = order[1];
        if (win[best] < cfg.minBest) continue;
        if (win[best] - win[second] < 0.04) continue;
        if (level !== 'easy' && best === 0) continue; // number 1 must not be the obvious answer
        return {
          level, max: M, rounds: cfg.rounds, reveal: cfg.reveal,
          bots: bots.map((b) => ({ w: b.w, full: b.full, vague: b.vague })),
          win, best: best + 1,
        };
      }
      throw new Error('could not generate a lowest-unique puzzle');
    },

    validate(p) {
      const probs = p.bots.map((b) => norm(b.w));
      const dp = winChances(probs, p.max);
      if (p.bots.length <= 5) {
        const bf = winChancesBrute(probs, p.max);
        for (let i = 0; i < p.max; i++) if (Math.abs(bf[i] - dp[i]) > 1e-9) return 'DP and brute force disagree at ' + (i + 1);
      }
      for (let i = 0; i < p.max; i++) if (Math.abs(dp[i] - p.win[i]) > 1e-9) return 'stored win chance wrong at ' + (i + 1);
      const mx = Math.max(...dp);
      if (dp.indexOf(mx) + 1 !== p.best) return 'best number mismatch';
      if (dp.filter((v) => Math.abs(v - mx) < 0.04).length !== 1) return 'best number not clear enough';
      if (mx < 0.1) return 'game too luck-driven';
      if (p.rounds < 3) return 'too few rounds';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let round = 0, done = false, wins = 0, quality = 0;
      const history = [];
      const probs = p.bots.map((b) => norm(b.w));
      const sample = (pr) => { let r = ctx.rng(), acc = 0; for (let i = 0; i < pr.length; i++) { acc += pr[i]; if (r < acc) return i + 1; } return pr.length; };
      const bestWin = Math.max(...p.win);

      const info = el('div', { class: 'muted' });
      const botBox = el('div', { class: 'log', style: { width: '100%' } });
      p.bots.forEach((b, i) => {
        const txt = p.reveal === 'full' ? 'Bot ' + (i + 1) + ' ' + b.full : p.reveal === 'vague' ? 'Bot ' + (i + 1) + ' ' + b.vague : 'Bot ' + (i + 1) + ': habit unknown';
        botBox.appendChild(el('div', null, txt));
      });
      const log = el('div', { class: 'log', style: { minHeight: '60px', width: '100%' } });
      const btns = [];
      const row = el('div', { class: 'row', style: { margin: '12px 0' } });
      for (let n = 1; n <= p.max; n++) {
        const b = el('button', { class: 'tile', style: { width: '48px', height: '48px', fontWeight: 700 }, onclick: () => play(n) }, String(n));
        btns.push(b);
        row.appendChild(b);
      }

      function refresh() {
        info.textContent = 'Round ' + Math.min(round + 1, p.rounds) + ' of ' + p.rounds + '. Wins so far: ' + wins + '.';
        btns.forEach((b) => { b.disabled = done; });
      }
      function play(n) {
        if (done) return;
        const picks = probs.map(sample);
        const winner = roundOutcome(picks, n);
        const won = winner === n;
        if (won) wins++;
        quality += p.win[n - 1] / bestWin;
        history.push({ n, picks });
        log.appendChild(el('div', null, '#' + (round + 1) + '  you: ' + n + '  bots: ' + picks.join(' ') + '   →   ' +
          (winner === null ? 'no unique number, no winner' : won ? 'you win with ' + n : 'a bot wins with ' + winner) +
          '   (your chance was ' + Math.round(p.win[n - 1] * 100) + '%)'));
        log.scrollTop = log.scrollHeight;
        round++;
        if (round >= p.rounds) finish();
        refresh();
      }
      function finish() {
        done = true;
        const eff = quality / p.rounds;
        const ok = eff >= 0.8;
        const table = p.win.map((v, i) => (i + 1) + ': ' + Math.round(v * 100) + '%').join(', ');
        const habits = p.bots.map((b, i) => 'Bot ' + (i + 1) + ' ' + b.full).join('; ');
        ctx.report({
          solved: ok, score: ok ? Math.round(eff * 100) / 100 + wins : 0,
          detail: 'Your choices averaged <b>' + Math.round(eff * 100) + '%</b> of the best possible winning chance (need 80%). You won ' + wins + ' of ' + p.rounds +
            ' rounds. The best number was <b>' + p.best + '</b> (' + Math.round(bestWin * 100) + '% to win). Win chance per number: ' + table + '. Habits: ' + habits + '.',
        });
      }

      root.append(
        el('div', null, 'Pick a number from ', el('b', null, '1 to ' + p.max), ' against ', el('b', null, p.bots.length + ' bots'),
          '. The lowest number picked by exactly one player wins.'),
        botBox, row, info, log);
      refresh();
    },
  });
})();
