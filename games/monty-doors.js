/* Door Switch Odds: a prize hides behind one of several doors; a host opens some empty doors under a stated
 * behaviour; pick the door with the best chance. Exact posteriors by enumeration. */
(function () {
  const MA = window.MindArena;

  const CFG = {
    easy: { rounds: 5, nMin: 3, nMax: 4, policies: ['knowing', 'ignorant'], pass: 5 },
    medium: { rounds: 6, nMin: 4, nMax: 6, policies: ['knowing', 'ignorant', 'lowest'], pass: 5 },
    hard: { rounds: 7, nMin: 4, nMax: 7, policies: ['knowing', 'ignorant', 'lowest', 'wrong', 'right'], pass: 6 },
  };

  const POLICY_TEXT = {
    knowing: 'The host knows where the prize is and opens {k} random empty door(s) among the ones you did not pick.',
    ignorant: 'The host does not know where the prize is. They opened {k} random door(s) you did not pick, and by luck all were empty.',
    lowest: 'The host knows where the prize is and always opens the {k} lowest-numbered empty door(s) you did not pick.',
    wrong: 'The host only opens doors when your first pick is wrong; then they open {k} random empty door(s) you did not pick.',
    right: 'The host only opens doors when your first pick is right; then they open {k} random door(s) you did not pick.',
  };

  function choose(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }

  function subsets(arr, k) {
    if (k === 0) return [[]];
    if (arr.length < k) return [];
    const out = [];
    for (let i = 0; i <= arr.length - k; i++) for (const rest of subsets(arr.slice(i + 1), k - 1)) out.push([arr[i], ...rest]);
    return out;
  }

  // Host behaviour: all opening sets the host might choose for a given (pick, prize).
  function allowedSets(policy, n, k, pick, prize) {
    const all = [];
    for (let d = 0; d < n; d++) all.push(d);
    const unchosen = all.filter((d) => d !== pick);
    if (policy === 'ignorant') return subsets(unchosen, k);
    const empties = unchosen.filter((d) => d !== prize);
    if (policy === 'knowing') return subsets(empties, k);
    if (policy === 'lowest') return [empties.slice(0, k)];
    if (policy === 'wrong') return prize === pick ? [] : subsets(empties, k);
    if (policy === 'right') return prize === pick ? subsets(unchosen, k) : [];
    return [];
  }

  // Posterior probability of the prize behind each door, given the observed opened set (all empty).
  function posterior(policy, n, k, pick, opened) {
    const w = [];
    for (let prize = 0; prize < n; prize++) {
      let lik = 0;
      if (!opened.includes(prize)) {
        const sets = allowedSets(policy, n, k, pick, prize);
        if (sets.some((s) => s.length === opened.length && s.every((d) => opened.includes(d)))) lik = 1 / sets.length;
      }
      w.push(lik);
    }
    const tot = w.reduce((a, b) => a + b, 0);
    return tot > 0 ? w.map((x) => x / tot) : null;
  }

  function bestDoor(probs) {
    const max = Math.max(...probs);
    const tops = probs.map((p, d) => d).filter((d) => Math.abs(probs[d] - max) < 1e-9);
    const positive = probs.filter((p) => p > 1e-9);
    if (positive.length > 1 && positive.every((p) => Math.abs(p - max) < 1e-9)) return 'same';
    return tops.length === 1 ? tops[0] : null;
  }

  function makeRound(rng, cfg) {
    for (let tries = 0; tries < 500; tries++) {
      const policy = rng.pick(cfg.policies);
      const n = rng.int(cfg.nMin, cfg.nMax);
      const k = rng.int(1, n - 2);
      const pick = rng.int(0, n - 1);
      const prize = rng.int(0, n - 1);
      const sets = allowedSets(policy, n, k, pick, prize);
      if (!sets.length) continue;
      const opened = rng.pick(sets).slice().sort((a, b) => a - b);
      if (opened.includes(prize)) continue;
      const probs = posterior(policy, n, k, pick, opened);
      if (!probs) continue;
      const answer = bestDoor(probs);
      if (answer === null) continue;
      const remaining = probs.map((_, d) => d).filter((d) => !opened.includes(d));
      if (remaining.length < 2) continue;
      return { policy, n, k, pick, opened, probs, answer, text: POLICY_TEXT[policy].replace('{k}', k) };
    }
    throw new Error('no round');
  }

  // Independent check using closed forms where they exist.
  function closedForm(r) {
    const { policy, n, k, pick, opened } = r;
    const rem = [];
    for (let d = 0; d < n; d++) if (!opened.includes(d)) rem.push(d);
    let w;
    if (policy === 'knowing') w = rem.map((d) => (d === pick ? 1 / choose(n - 1, k) : 1 / choose(n - 2, k)));
    else if (policy === 'ignorant') w = rem.map(() => 1);
    else if (policy === 'wrong') w = rem.map((d) => (d === pick ? 0 : 1));
    else if (policy === 'right') w = rem.map((d) => (d === pick ? 1 : 0));
    else {
      // lowest: prize at d is consistent iff the k lowest empty unchosen doors are exactly `opened`.
      w = rem.map((prize) => {
        const empties = [];
        for (let x = 0; x < n; x++) if (x !== pick && x !== prize) empties.push(x);
        const low = empties.slice(0, k);
        return low.length === k && low.every((x) => opened.includes(x)) ? 1 : 0;
      });
    }
    const tot = w.reduce((a, b) => a + b, 0);
    const out = new Array(n).fill(0);
    rem.forEach((d, i) => { out[d] = w[i] / tot; });
    return out;
  }

  MA.register({
    id: 'monty-doors',
    title: 'Door Switch Odds',
    skills: ['probability', 'deduction'],
    inspiredBy: [{ show: 'The Genius', game: 'Probability-based elimination matches (generic)' }],
    summary: 'A host opens empty doors under changing rules: stay, switch, or does it not matter?',
    rules: `<p>A prize is hidden behind one of several numbered doors, all equally likely at the start. You pick a door, then a host opens
      some empty doors. Each round states <i>how</i> the host behaves. Choose the remaining door with the best chance of hiding the prize,
      or choose "No difference" if every remaining door is equally likely.</p>
      <p>Rounds are independent. After each answer you see the exact probabilities. Reach the pass mark to win the set.</p>
      <p><b>Technique:</b> ask "how likely was this exact opening under each possible prize position?" Doors the host was forced
      to avoid gain probability; a host who opens at random (and happened to miss the prize) tells you nothing extra. Always weigh
      the host's rule, not only what you saw.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      const rounds = [];
      for (let i = 0; i < cfg.rounds; i++) rounds.push(makeRound(rng, cfg));
      return { rounds, pass: cfg.pass };
    },

    validate(p) {
      if (!p.rounds || !p.rounds.length) return 'no rounds';
      for (const r of p.rounds) {
        if (r.opened.length !== r.k || r.opened.includes(r.pick)) return 'bad opened set';
        const cf = closedForm(r);
        for (let d = 0; d < r.n; d++) if (Math.abs(cf[d] - r.probs[d]) > 1e-9) return 'probability mismatch';
        if (Math.abs(r.probs.reduce((a, b) => a + b, 0) - 1) > 1e-9) return 'not normalised';
        if (bestDoor(cf) !== r.answer) return 'answer mismatch';
        if (r.answer !== 'same' && r.opened.includes(r.answer)) return 'answer is open';
      }
      return p.pass <= p.rounds.length || 'bad pass mark';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let idx = 0;
      let correct = 0;
      let answered = false;
      const pct = (x) => Math.round(x * 1000) / 10 + '%';
      const board = el('div');
      const logBox = el('div', { class: 'log', style: { marginTop: '10px' } });
      root.append(board, logBox);

      function show() {
        board.innerHTML = '';
        answered = false;
        const r = p.rounds[idx];
        ctx.setStatus('Round ' + (idx + 1) + ' of ' + p.rounds.length + ' · correct so far: ' + correct);
        const doors = el('div', { class: 'row', style: { margin: '12px 0' } });
        for (let d = 0; d < r.n; d++) {
          const open = r.opened.includes(d);
          const tile = el('div', {
            class: 'tile' + (d === r.pick ? ' sel' : ''),
            style: { width: '64px', height: '90px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', fontWeight: 700, opacity: open ? 0.45 : 1, cursor: open ? 'default' : 'pointer' },
            onclick: () => { if (!open) answer(d); },
          }, el('span', { class: 'idx' }, open ? 'open' : d === r.pick ? 'your pick' : ''), open ? '∅' : String(d + 1));
          doors.append(tile);
        }
        board.append(
          el('p', {}, r.text),
          el('p', { class: 'muted' }, 'You picked door ' + (r.pick + 1) + '. Doors opened (empty): ' + r.opened.map((d) => d + 1).join(', ') + '. Which door is best?'),
          doors,
          el('button', { onclick: () => answer('same') }, 'No difference'));
      }

      function answer(choice) {
        if (answered) return;
        answered = true;
        const r = p.rounds[idx];
        const ok = choice === r.answer;
        if (ok) correct++;
        const probsTxt = r.probs.map((x, d) => (r.opened.includes(d) ? null : 'door ' + (d + 1) + ': ' + pct(x))).filter(Boolean).join(' · ');
        const best = r.answer === 'same' ? 'no difference' : 'door ' + (r.answer + 1);
        logBox.append(el('div', { class: ok ? 'good' : 'bad' }, 'Round ' + (idx + 1) + ': ' + (ok ? 'correct' : 'wrong') + ' (best: ' + best + ') — ' + probsTxt));
        board.append(el('div', { style: { marginTop: '12px' } },
          el('button', { class: 'primary', onclick: next }, idx + 1 < p.rounds.length ? 'Next round' : 'Finish')));
      }

      function next() {
        idx++;
        if (idx < p.rounds.length) { show(); return; }
        const solved = correct >= p.pass;
        board.innerHTML = '';
        ctx.report({
          solved,
          score: correct / p.rounds.length,
          detail: 'You got <b>' + correct + '/' + p.rounds.length + '</b> (pass mark ' + p.pass + '). Exact odds:<br>' +
            p.rounds.map((r, i) => (i + 1) + '. ' + r.policy + ': ' + r.probs.map((x, d) => (r.opened.includes(d) ? '' : (d + 1) + '=' + pct(x))).filter(Boolean).join(', ')).join('<br>'),
        });
      }

      show();
    },
  });
})();
