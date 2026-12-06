/* Code Breaker: deduce a secret code of distinct digits from strike/ball feedback. */
(function () {
  const MA = window.MindArena;
  const CFG = {
    easy: { len: 3, digits: '123456789', guesses: 10 },
    medium: { len: 4, digits: '0123456789', guesses: 10 },
    hard: { len: 4, digits: '0123456789', guesses: 7 },
  };
  function score(secret, guess) {
    let s = 0, b = 0;
    for (let i = 0; i < guess.length; i++) {
      if (guess[i] === secret[i]) s++;
      else if (secret.includes(guess[i])) b++;
    }
    return { s, b };
  }
  function allCodes(len, digits) {
    const out = [];
    (function rec(pre) {
      if (pre.length === len) { out.push(pre); return; }
      for (const d of digits) if (!pre.includes(d)) rec(pre + d);
    })('');
    return out;
  }

  MA.register({
    id: 'code-breaker',
    title: 'Code Breaker',
    skills: ['deduction'],
    inspiredBy: [
      { show: "The Devil's Plan", game: 'Secret Numbers (S1, deduce your number from limited information)' },
      { show: 'Korean variety & strategy shows', game: 'Number baseball (strike/ball) rounds' },
    ],
    summary: 'Crack a secret code of distinct digits using strike/ball feedback in as few guesses as possible.',
    rules: `<p>The secret code has distinct digits. After each guess you learn the number of <b>strikes</b>
      (right digit, right place) and <b>balls</b> (right digit, wrong place).</p>
      <p>Crack it within the guess limit. The <b>Consistent codes</b> button tells you how many codes still fit every clue, a good
      check that you're extracting all the information.</p>
      <p><b>Technique:</b> open with guesses that cover disjoint digits (1234, 5678) to learn <i>which</i> digits are in play,
      then use position-shifting guesses to locate them. Before each guess, ask: which answer would split the remaining codes most evenly?</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const secret = rng.sample(cfg.digits.split(''), cfg.len).join('');
      return { secret, len: cfg.len, digits: cfg.digits, guesses: cfg.guesses };
    },

    validate(p) {
      if (new Set(p.secret).size !== p.len) return 'digits must be distinct';
      return [...p.secret].every((d) => p.digits.includes(d)) || 'bad digit';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const history = [];
      let done = false;
      const input = el('input', { type: 'text', maxlength: p.len, placeholder: p.len + ' distinct digits', style: { width: '170px', fontSize: '22px', letterSpacing: '6px' } });
      const table = el('div', { class: 'log', style: { fontSize: '16px', maxHeight: 'none' } });
      const left = el('span');
      const out = el('span', { class: 'muted' });
      const pad = el('div', { class: 'row', style: { marginTop: '12px' } });
      const marks = {};
      for (const d of p.digits) {
        const b = el('button', { title: 'Click to cycle your note: unknown → in → out', style: { minWidth: '40px' } }, d);
        marks[d] = 0;
        b.addEventListener('click', () => {
          marks[d] = (marks[d] + 1) % 3;
          b.style.background = ['', 'rgba(76,195,138,.35)', 'rgba(229,96,77,.25)'][marks[d]];
          b.style.textDecoration = marks[d] === 2 ? 'line-through' : 'none';
        });
        pad.appendChild(b);
      }
      const guess = () => {
        if (done) return;
        const g = input.value.trim();
        if (g.length !== p.len || new Set(g).size !== p.len || ![...g].every((c) => p.digits.includes(c))) {
          ctx.setStatus('Enter ' + p.len + ' distinct digits from ' + p.digits + '.'); return;
        }
        ctx.setStatus('');
        const r = score(p.secret, g);
        history.push({ g, ...r });
        table.append(el('div', null, String(history.length).padStart(2, ' ') + '.  ' + g + '   ' + r.s + 'S ' + r.b + 'B'));
        input.value = '';
        if (r.s === p.len) { done = true; ctx.report({ solved: true, score: p.guesses - history.length + 1, detail: 'Cracked in ' + history.length + ' guesses.' }); }
        else if (history.length >= p.guesses) { done = true; ctx.report({ solved: false, detail: 'The code was <b>' + p.secret + '</b>.' }); }
        paint();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') guess(); });
      const consistent = () => {
        const codes = allCodes(p.len, p.digits).filter((c) => history.every((h) => { const r = score(c, h.g); return r.s === h.s && r.b === h.b; }));
        out.textContent = codes.length + ' code(s) still consistent' + (codes.length <= 6 ? ': ' + codes.join(', ') : '');
      };
      function paint() { left.innerHTML = 'Guesses left: <b>' + (p.guesses - history.length) + '</b>'; }
      root.append(
        el('div', { class: 'row' }, input, el('button', { class: 'primary', onclick: guess }, 'Guess'), left),
        el('div', { class: 'row', style: { margin: '10px 0' } }, el('button', { class: 'ghost', onclick: consistent }, 'Consistent codes'), out),
        table,
        el('div', { class: 'muted', style: { marginTop: '10px' } }, 'Scratch pad (your own notes, click to cycle):'), pad);
      paint();
      input.focus();
    },
  });
})();
