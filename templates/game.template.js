/* __TITLE__: TODO one-line description of the puzzle.
 * Created from templates/game.template.js. See docs/PLUGIN_FORMAT.md for the full contract.
 * The placeholder game below works as-is (add up the numbers) so tests pass right after scaffolding;
 * replace generate / validate / render with the real mechanic. */
(function () {
  const MA = window.MindArena;

  // Difficulty knobs. Levels should change the *thinking* (hidden info, fewer tries, lures), not only the size.
  const CFG = {
    easy: { count: 3, max: 9 },
    medium: { count: 4, max: 20 },
    hard: { count: 5, max: 50 },
  };

  // Pure helpers (no DOM) go here so generate() and validate() can share them.
  function solve(numbers) {
    return numbers.reduce((a, b) => a + b, 0);
  }

  MA.register({
    id: '__ID__',
    title: '__TITLE__',
    skills: [__SKILLS__], // keys of MindArena.SKILLS in core/engine.js
    inspiredBy: [{ show: '__SHOW__', game: '__SHOW_GAME__' }],
    summary: 'TODO: one sentence for the home card.',
    rules: `<p>TODO: explain the rules in your own words.</p>
      <p><b>Technique:</b> TODO: how a player gets better at this.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    // Pure function of (rng, level): no DOM, no Math.random, no Date. Return JSON-serialisable data.
    generate(rng, level) {
      const cfg = CFG[level];
      const numbers = Array.from({ length: cfg.count }, () => rng.int(1, cfg.max));
      return { numbers, answer: solve(numbers) };
    },

    // Independent self-check, run by tests/run.js on 40 seeds per level. Return true or an error string.
    validate(p) {
      if (!Array.isArray(p.numbers) || !p.numbers.length) return 'no numbers';
      return solve(p.numbers) === p.answer || 'answer mismatch';
    },

    // Build the UI in `root`. Call ctx.report(...) exactly once when the attempt ends.
    // Return a cleanup function if you start timers or add document-level listeners.
    render(root, p, ctx) {
      const { el } = ctx;
      let done = false;
      const input = el('input', { type: 'number', style: { width: '140px', fontSize: '20px' } });
      const submit = () => {
        if (done) return;
        const v = Number(input.value);
        if (input.value === '' || Number.isNaN(v)) { ctx.setStatus('Enter a number.'); return; }
        done = true;
        ctx.report({ solved: v === p.answer, score: v === p.answer ? 1 : 0, detail: 'Answer: <b>' + p.answer + '</b>.' });
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      root.append(
        el('div', { class: 'row', style: { fontSize: '28px', fontWeight: 700, margin: '8px 0 16px' } }, p.numbers.join(' + ') + ' = ?'),
        el('div', { class: 'row' }, input, el('button', { class: 'primary', onclick: submit }, 'Check')));
      input.focus();
    },
  });
})();
