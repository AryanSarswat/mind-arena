/* Dice Duel: the AI claims one custom die; you reply with the die that beats it most often.
 * Created from templates/game.template.js. See docs/PLUGIN_FORMAT.md for the full contract. */
(function () {
  const MA = window.MindArena;

  // Levels change the thinking: easy has a clear winner, medium/hard add a lure (the highest-average die is NOT the best reply).
  const CFG = {
    easy: { dice: 3, max: 9, lure: false, margin: 8 },
    medium: { dice: 3, max: 12, lure: true, margin: 6 },
    hard: { dice: 4, max: 15, lure: true, margin: 4 },
  };
  const NAMES = 'ABCD';

  // Win score of die a against die b in half-points out of 72 (win = 2, tie = 1 per face pair).
  function score(a, b) {
    let s = 0;
    for (const x of a) for (const y of b) s += x > y ? 2 : x === y ? 1 : 0;
    return s;
  }
  const sum = (d) => d.reduce((s, v) => s + v, 0);

  // Best reply analysis against die index `ai`: returns {scores, best, unique, margin}.
  function analyse(dice, ai) {
    const scores = dice.map((d, i) => (i === ai ? null : score(d, dice[ai])));
    let best = -1;
    scores.forEach((s, i) => { if (s !== null && (best < 0 || s > scores[best])) best = i; });
    const others = scores.map((s, i) => (i === best || s === null ? -1 : s));
    const second = Math.max(...others);
    return { scores, best, margin: scores[best] - second };
  }

  function meanLure(dice, ai, best) {
    // true if some other reply has a strictly higher face sum than the best reply
    return dice.some((d, i) => i !== ai && i !== best && sum(d) > sum(dice[best]));
  }

  MA.register({
    id: 'dice-race',
    title: 'Dice Duel',
    skills: ['probability', 'strategy'],
    inspiredBy: [{ show: 'The Genius', game: 'Dice and chance-based matches (generic)' }],
    summary: 'The AI takes one custom die. Pick the reply die that wins most often: averages can lie.',
    rules: `<p>Several oddly numbered six-sided dice are on the table. The AI claims one of them first. You then choose <b>one of the remaining dice</b>.
      Both dice are rolled and the higher face wins the roll (equal faces are a draw). Your goal is to choose the reply with the <b>best
      chance of beating the AI's die</b>. After you choose, ten rolls are played for fun, and then the exact odds are revealed.</p>
      <p>You are solved when your pick has the highest win chance among the available replies, however the rolls fall.</p>
      <p><b>Technique:</b> do not compare averages. Compare the two dice face by face: list all 36 face pairs and count how many your die wins
      (draws count as half). Sort each die's faces and sweep through them, since one die can beat another often yet lose to a third.
      Dice that beat each other in a circle are common, so the best reply depends on the die you face.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 4000; attempt++) {
        const dice = [];
        for (let i = 0; i < cfg.dice; i++) {
          dice.push(Array.from({ length: 6 }, () => rng.int(1, cfg.max)).sort((a, b) => a - b));
        }
        const ai = rng.int(0, cfg.dice - 1);
        const an = analyse(dice, ai);
        if (an.scores[an.best] < 42 || an.margin < cfg.margin) continue; // need >= 58% and a clear best
        if (cfg.lure && !meanLure(dice, ai, an.best)) continue;
        if (!cfg.lure && sum(dice[an.best]) < sum(dice[ai])) continue;
        return { dice, ai, best: an.best, scores: an.scores };
      }
      throw new Error('dice-race: generation failed');
    },

    validate(p) {
      if (!Array.isArray(p.dice) || p.dice.length < 3) return 'need at least 3 dice';
      if (p.dice.some((d) => d.length !== 6)) return 'each die needs 6 faces';
      // independent recount with explicit counters
      const wins = p.dice.map((d, i) => {
        if (i === p.ai) return null;
        let w = 0, t = 0;
        for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
          if (d[a] > p.dice[p.ai][b]) w++; else if (d[a] === p.dice[p.ai][b]) t++;
        }
        return w + t / 2;
      });
      const top = Math.max(...wins.filter((w) => w !== null));
      const winners = wins.filter((w) => w === top).length;
      if (winners !== 1) return 'best reply not unique';
      if (wins[p.best] !== top) return 'best index wrong';
      if (top < 21) return 'best reply is under 58%';
      if (p.scores[p.best] !== top * 2) return 'stored score mismatch';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      let done = false;
      const diceEls = [];
      const pct = (s) => (s / 72 * 100).toFixed(1) + '%';

      function dieEl(i) {
        const isAi = i === p.ai;
        return el('div', {
          class: 'tile',
          style: { padding: '10px 14px', minWidth: '150px', cursor: isAi || done ? 'default' : 'pointer', opacity: isAi ? 0.8 : 1 },
          onclick: () => choose(i),
        },
        el('div', { style: { fontWeight: 700, marginBottom: '4px' } }, 'Die ' + NAMES[i] + (isAi ? ' (AI)' : '')),
        el('div', { style: { fontSize: '20px', letterSpacing: '2px' } }, p.dice[i].join(' ')),
        el('div', { class: 'muted' }, ''));
      }

      function choose(i) {
        if (done || i === p.ai) return;
        done = true;
        const ok = p.scores[i] === p.scores[p.best];
        let mine = 0, theirs = 0;
        const rolls = [];
        for (let r = 0; r < 10; r++) {
          const a = p.dice[i][ctx.rng.int(0, 5)], b = p.dice[p.ai][ctx.rng.int(0, 5)];
          if (a > b) mine++; else if (b > a) theirs++;
          rolls.push(a + '–' + b);
        }
        diceEls.forEach((d, k) => {
          d.classList.toggle('sel', k === i);
          const note = d.querySelector('.muted');
          if (k !== p.ai) note.textContent = 'beats Die ' + NAMES[p.ai] + ' ' + pct(p.scores[k]);
        });
        const table = p.dice.map((d, k) => k === p.ai ? null : 'Die ' + NAMES[k] + ' (sum ' + sum(d) + '): ' + pct(p.scores[k])).filter(Boolean).join('; ');
        ctx.report({
          solved: ok,
          score: ok ? 1 : 0,
          detail: 'You chose Die ' + NAMES[i] + ' and won ' + mine + ', lost ' + theirs + ', drew ' + (10 - mine - theirs) + ' of 10 rolls (' + rolls.join(', ') + '). ' +
            'Exact win chances against Die ' + NAMES[p.ai] + ': ' + table + '. The best reply was <b>Die ' + NAMES[p.best] + '</b>.',
        });
      }

      p.dice.forEach((_, i) => diceEls.push(dieEl(i)));
      root.append(
        el('div', null, 'The AI took ', el('b', null, 'Die ' + NAMES[p.ai]), '. Click the die you want to reply with.'),
        el('div', { class: 'row', style: { margin: '14px 0', alignItems: 'stretch' } }, ...diceEls));
    },
  });
})();
