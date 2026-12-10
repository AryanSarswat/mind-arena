/* Suspect Statements: honest people always tell the truth, liars always lie; deduce who is who from what they say. */
(function () {
  const MA = window.MindArena;
  const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const COLORS = ['#e5604d', '#f2c94c', '#4a8fe7', '#4cc38a', '#b46ee8', '#ef8fc2', '#7fd1d9'];
  const CFG = {
    easy: { n: 4, types: ['liar', 'honest', 'same', 'diff'], showCount: true },
    medium: { n: 5, types: ['liar', 'honest', 'same', 'diff', 'either', 'both'], showCount: true },
    hard: { n: 7, types: ['liar', 'honest', 'same', 'diff', 'either', 'both', 'count'], showCount: false },
  };

  // honest[i] === true means suspect i tells the truth. Statement truth under an assignment:
  function holds(s, honest) {
    switch (s.type) {
      case 'liar': return !honest[s.a];
      case 'honest': return honest[s.a];
      case 'same': return honest[s.a] === honest[s.b];
      case 'diff': return honest[s.a] !== honest[s.b];
      case 'either': return !honest[s.a] || !honest[s.b];
      case 'both': return !honest[s.a] && !honest[s.b];
      case 'count': return honest.filter((h) => !h).length === s.k;
      default: return false;
    }
  }

  function text(s) {
    const a = NAMES[s.a], b = NAMES[s.b];
    switch (s.type) {
      case 'liar': return a + ' is lying.';
      case 'honest': return a + ' is telling the truth.';
      case 'same': return a + ' and ' + b + ' are the same kind.';
      case 'diff': return a + ' and ' + b + ' are different kinds.';
      case 'either': return 'At least one of ' + a + ' and ' + b + ' is lying.';
      case 'both': return a + ' and ' + b + ' are both lying.';
      case 'count': return 'Exactly ' + s.k + ' of us ' + (s.k === 1 ? 'is' : 'are') + ' lying.';
      default: return '?';
    }
  }

  // Brute force every assignment: returns all that are consistent with every statement.
  function solutions(n, statements) {
    const out = [];
    for (let m = 0; m < (1 << n); m++) {
      const honest = [];
      for (let i = 0; i < n; i++) honest.push(!!((m >> i) & 1));
      if (statements.every((s) => holds(s, honest) === honest[s.by])) out.push(honest);
    }
    return out;
  }

  MA.register({
    id: 'liar-deduction',
    title: 'Suspect Statements',
    skills: ['deduction'],
    inspiredBy: [{ show: 'The Genius', game: 'Truth/lie statement deduction matches (various seasons)' }],
    summary: 'Everyone makes one claim about the group; honest ones tell the truth, liars lie. Work out who is who.',
    rules: `<p>Each suspect is either <b>honest</b> (every statement they make is true) or a <b>liar</b> (every statement they make is false).
      Each suspect makes one statement about the others. There is exactly one assignment that fits everything said.</p>
      <p>Click a suspect to cycle their guess: unknown → honest → liar. Mark everyone, then press <b>Submit</b>.
      On easy and medium the total number of liars is given; on hard it is not, and some statements talk about the whole group.</p>
      <p><b>Technique:</b> assume one speaker is honest, follow what their statement forces, and look for a contradiction;
      if you find one, they must be a liar. Start with statements that name a single person ("X is lying"), since they link two
      suspects with a clean either/or. Remember a liar's statement is false, so its negation holds.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const n = cfg.n;
      for (let attempt = 0; attempt < 5000; attempt++) {
        const honest = Array.from({ length: n }, () => rng.chance(0.55));
        const liars = honest.filter((h) => !h).length;
        if (liars === 0 || liars === n) continue;
        const statements = [];
        let ok = true;
        for (let by = 0; by < n && ok; by++) {
          let found = null;
          for (let t = 0; t < 60 && !found; t++) {
            const type = rng.pick(cfg.types);
            const others = Array.from({ length: n }, (_, i) => i).filter((i) => i !== by);
            const [a, b] = rng.sample(others, 2);
            const s = { by, type, a, b, k: type === 'count' ? rng.int(1, n - 1) : 0 };
            if (holds(s, honest) === honest[by]) found = s;
          }
          if (!found) ok = false; else statements.push(found);
        }
        if (!ok) continue;
        if (solutions(n, statements).length !== 1) continue;
        return { n, honest, statements, liars, showCount: cfg.showCount };
      }
      throw new Error('could not generate a unique puzzle');
    },

    validate(p) {
      if (p.statements.length !== p.n) return 'one statement per suspect';
      const sols = solutions(p.n, p.statements);
      if (sols.length !== 1) return 'expected unique solution, got ' + sols.length;
      if (sols[0].some((h, i) => h !== p.honest[i])) return 'stored solution differs from brute force';
      if (p.statements.some((s) => s.a === s.by || (s.type !== 'liar' && s.type !== 'honest' && s.type !== 'count' && s.b === s.by))) return 'self reference';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const guess = Array(p.n).fill(null); // null unknown, true honest, false liar
      let done = false;
      const cards = [];
      const row = el('div', { class: 'row', style: { alignItems: 'stretch', flexWrap: 'wrap' } });
      for (let i = 0; i < p.n; i++) {
        const badge = el('div', {
          class: 'tile', style: { width: '48px', height: '48px', background: COLORS[i], color: '#111', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '20px', margin: '0 auto 6px' },
        }, NAMES[i]);
        const state = el('div', { style: { textAlign: 'center', fontWeight: 700, marginTop: '6px' } }, '?');
        const card = el('div', {
          style: { width: '150px', padding: '10px', border: '2px solid transparent', borderRadius: '10px', cursor: 'pointer', background: 'rgba(127,127,127,0.12)' },
          onclick: () => { if (done) return; guess[i] = guess[i] === null ? true : guess[i] === true ? false : null; paint(); },
        }, badge, el('div', { style: { fontSize: '14px', minHeight: '56px', textAlign: 'center' } }, '“' + text(p.statements[i]) + '”'), state);
        cards.push({ card, state });
        row.append(card);
      }
      const submit = () => {
        if (done) return;
        if (guess.some((g) => g === null)) { ctx.setStatus('Mark every suspect as honest or liar first.'); return; }
        done = true;
        const right = guess.filter((g, i) => g === p.honest[i]).length;
        const ok = right === p.n;
        paint();
        ctx.report({
          solved: ok, score: right,
          detail: 'Honest: <b>' + (p.honest.map((h, i) => (h ? NAMES[i] : null)).filter(Boolean).join(', ') || 'none') + '</b>. Liars: <b>' +
            (p.honest.map((h, i) => (h ? null : NAMES[i])).filter(Boolean).join(', ') || 'none') + '</b>. You had ' + right + ' of ' + p.n + ' right.',
        });
      };
      root.append(
        el('div', { class: 'muted', style: { marginBottom: '8px' } }, p.showCount
          ? 'Exactly ' + p.liars + ' of the ' + p.n + ' suspects are liars.' : 'The number of liars is not given.'),
        row,
        el('div', { class: 'row', style: { marginTop: '12px' } },
          el('button', { onclick: () => { if (done) return; guess.fill(null); paint(); } }, 'Clear'),
          el('button', { class: 'primary', onclick: submit }, 'Submit')));
      paint();

      function paint() {
        cards.forEach(({ card, state }, i) => {
          const g = guess[i];
          state.textContent = g === null ? '?' : g ? 'Honest' : 'Liar';
          state.style.color = g === null ? '' : g ? '#4cc38a' : '#e5604d';
          card.style.borderColor = done ? (g === p.honest[i] ? '#4cc38a' : '#e5604d') : g === null ? 'transparent' : g ? '#4cc38a' : '#e5604d';
        });
      }
    },
  });
})();
