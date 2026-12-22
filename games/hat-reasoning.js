/* Hat Reasoning: everyone sees the other hats but not their own; deduce yours from who says "I know" each round. */
(function () {
  const MA = window.MindArena;

  // n players (player 0 is you). minDark = public announcement "at least this many hats are dark".
  // tMin..tMax: the round on which you first know your hat (so you see tMin-1 .. tMax-1 rounds of answers).
  const CFG = {
    easy: { n: 3, mins: [1], tMin: 2, tMax: 2 },
    medium: { n: 4, mins: [1, 2], tMin: 2, tMax: 3 },
    hard: { n: 5, mins: [1, 2, 3], tMin: 3, tMax: 4 },
  };
  const NAMES = ['You', 'Ana', 'Ben', 'Cy', 'Dee'];

  function pop(m) { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; }

  // Possible-worlds simulation. Bit i of a mask = 1 means player i wears a dark hat.
  // Each round every player says whether they know their own colour; all answers are public.
  // Returns an array of rounds, each an array of booleans (index = player).
  function simulate(n, minDark, hats) {
    let worlds = new Set();
    for (let m = 0; m < (1 << n); m++) if (pop(m) >= minDark) worlds.add(m);
    if (!worlds.has(hats)) return null;
    const vec = (w) => { const v = []; for (let i = 0; i < n; i++) v.push(!worlds.has(w ^ (1 << i))); return v; };
    const rounds = [];
    for (let r = 0; r < n + 2; r++) {
      const truth = vec(hats);
      rounds.push(truth);
      const key = truth.join();
      const next = new Set();
      worlds.forEach((w) => { if (vec(w).join() === key) next.add(w); });
      if (truth.every(Boolean)) break;
      worlds = next;
    }
    return rounds;
  }

  MA.register({
    id: 'hat-reasoning',
    title: 'Hat Reasoning',
    skills: ['deduction'],
    inspiredBy: [{ show: 'The Genius', game: 'Hat/colour inference matches (generic)' }],
    summary: 'See every hat but your own; deduce your colour from who says "I know" and who does not.',
    rules: `<p>Everyone wears a <b>dark</b> or <b>light</b> hat. You can see all the other hats but not your own, and they see yours.
      It is announced that <b>at least some number of hats are dark</b>.</p>
      <p>Each round, every player (you included) says at the same moment either <b>"I know my colour"</b> or <b>"I don't know"</b>,
      and everybody hears everyone. The table shows the other players' answers for each round so far. You said "I don't know"
      every round shown. Everyone reasons perfectly. Now it is your turn to work out your own hat: pick <b>Dark</b> or <b>Light</b>.</p>
      <p><b>Technique:</b> imagine your hat is dark, then imagine it is light, and for each story ask what the others would have said in round 1,
      round 2 and so on. A player who sees no other dark hats and the announcement needing one would know at once; if they did not,
      somebody else must be dark. Each "I don't know" removes a possibility; find the round where the two stories give different answers.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const n = cfg.n;
      for (let attempt = 0; attempt < 5000; attempt++) {
        const minDark = rng.pick(cfg.mins);
        const hats = rng.int(0, (1 << n) - 1);
        const rounds = simulate(n, minDark, hats);
        if (!rounds) continue;
        const t = rounds.findIndex((v) => v[0]) + 1;
        if (t < cfg.tMin || t > cfg.tMax) continue;
        const shown = rounds.slice(0, t - 1).map((v) => v.slice(1));
        return { n, minDark, hats, t, shown, mine: (hats & 1) ? 'dark' : 'light' };
      }
      throw new Error('could not generate a hat puzzle');
    },

    validate(p) {
      const matching = [];
      for (const c of [0, 1]) {
        const cand = (p.hats & ~1) | c;
        const rounds = simulate(p.n, p.minDark, cand);
        if (!rounds || rounds.length < p.shown.length) continue;
        let ok = true;
        for (let r = 0; r < p.shown.length; r++) {
          if (rounds[r][0]) ok = false; // I said "don't know" in every shown round
          if (rounds[r].slice(1).join() !== p.shown[r].join()) ok = false;
        }
        if (ok) matching.push(c ? 'dark' : 'light');
      }
      if (matching.length !== 1) return 'expected exactly one consistent hat, got ' + matching.length;
      if (matching[0] !== p.mine) return 'stored answer differs from brute force';
      if (p.shown.length !== p.t - 1) return 'transcript length mismatch';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let done = false;
      const hat = (color, label) => el('div', { style: { textAlign: 'center', width: '64px' } },
        el('div', {
          class: 'tile',
          style: {
            width: '44px', height: '44px', margin: '0 auto 4px', borderRadius: '50%', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontWeight: 800, background: color === 'dark' ? '#2b2b3a' : color === 'light' ? '#f1ede2' : 'transparent',
            color: color === 'dark' ? '#fff' : '#222', border: '2px solid #888',
          },
        }, color ? '' : '?'),
        el('div', { style: { fontSize: '13px' } }, label));
      const people = el('div', { class: 'row', style: { flexWrap: 'wrap', marginBottom: '10px' } }, hat(null, 'You'));
      for (let i = 1; i < p.n; i++) people.append(hat(((p.hats >> i) & 1) ? 'dark' : 'light', NAMES[i]));

      const table = el('table', { style: { borderCollapse: 'collapse', margin: '8px 0' } });
      const head = el('tr', {}, el('th', { style: { padding: '4px 10px' } }, 'Round'));
      for (let i = 0; i < p.n; i++) head.append(el('th', { style: { padding: '4px 10px' } }, NAMES[i]));
      table.append(head);
      p.shown.forEach((v, r) => {
        const tr = el('tr', {}, el('td', { style: { padding: '4px 10px', textAlign: 'center' } }, String(r + 1)));
        tr.append(el('td', { style: { padding: '4px 10px', textAlign: 'center', opacity: 0.7 } }, "don't know"));
        v.forEach((k) => tr.append(el('td', { style: { padding: '4px 10px', textAlign: 'center', fontWeight: k ? 700 : 400, color: k ? '#4cc38a' : '' } }, k ? 'I know!' : "don't know")));
        table.append(tr);
      });
      if (!p.shown.length) table.append(el('tr', {}, el('td', { colspan: p.n + 1 }, 'No rounds yet.')));

      const answer = (c) => {
        if (done) return;
        done = true;
        const ok = c === p.mine;
        const seen = Array.from({ length: p.n - 1 }, (_, i) => ((p.hats >> (i + 1)) & 1)).reduce((a, b) => a + b, 0);
        ctx.report({
          solved: ok, score: ok ? 1 : 0,
          detail: 'Your hat was <b>' + p.mine + '</b>. You see ' + seen + ' dark hat' + (seen === 1 ? '' : 's') + ' among the others, and at least ' +
            p.minDark + ' must be dark. You first know on round ' + p.t + ': had your hat been ' + (p.mine === 'dark' ? 'light' : 'dark') +
            ', the answers in rounds 1 to ' + (p.t - 1) + ' would have been different, or you would have known earlier.',
        });
      };
      root.append(
        el('div', { class: 'muted', style: { marginBottom: '8px' } }, 'Announced: at least ' + p.minDark + ' of the ' + p.n + ' hats ' + (p.minDark === 1 ? 'is' : 'are') + ' dark.'),
        people, table,
        el('div', { class: 'row' },
          el('button', { class: 'primary', onclick: () => answer('dark') }, 'My hat is dark'),
          el('button', { class: 'primary', onclick: () => answer('light') }, 'My hat is light')));
    },
  });
})();
