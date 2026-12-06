/* Black & White: 9-round tile duel vs an AI where you only ever see the colour of the opponent's tile. */
(function () {
  const MA = window.MindArena;
  const isBlack = (t) => t % 2 === 0; // 0,2,4,6,8 black; 1,3,5,7 white
  const colorName = (t) => (isBlack(t) ? 'BLACK' : 'WHITE');

  MA.register({
    id: 'black-white',
    title: 'Black & White',
    skills: ['deduction', 'strategy', 'probability'],
    inspiredBy: [{ show: 'The Genius', game: 'Black and White (S2 death match, 0–8 tiles)' }],
    summary: 'Play a 9-round tile duel where you see only the colour of your opponent\'s tile. Track what they have left and outplay them.',
    rules: `<p>You and the AI each hold tiles <b>0–8</b>. Even tiles (0, 2, 4, 6, 8) are <b>black</b>; odd tiles (1, 3, 5, 7) are <b>white</b>.</p>
      <p>Each round the leader plays a tile face-down; the follower sees only its <b>colour</b> and then plays. The higher number wins the round
      and leads the next one (a tie scores nothing and the leader stays). Numbers are never revealed, only who won.</p>
      <p>Win more of the 9 rounds (the game ends early once someone has 5). Use the <b>tracker</b> to cross out tiles the opponent cannot still hold.</p>
      <p><b>Technique:</b> every result is a clue. If their black tile beat your 5, it was 6 or 8. Count colours: once they've played
      all four whites, every remaining tile is black. Sacrifice your 0 or 1 when you expect to lose anyway, and save 8 for a round you must win.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      return { first: rng.chance(0.5) ? 'you' : 'ai', aiSkill: { easy: 0.35, medium: 0.7, hard: 0.9 }[level] };
    },

    validate(p) {
      return (p.first === 'you' || p.first === 'ai') && p.aiSkill > 0 || 'bad puzzle';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const rng = ctx.rng;
      const mine = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      const ai = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      // AI's knowledge of your remaining colour counts
      const youLeft = { black: 5, white: 4 };
      let leader = p.first, round = 1, myWins = 0, aiWins = 0, aiTile = null, done = false;
      const aiPlayed = [];

      const status = el('div', { style: { fontSize: '17px', margin: '6px 0 10px' } });
      const hand = el('div', { class: 'row' });
      const logBox = el('div', { class: 'log' });
      const tracker = el('div', { class: 'row' });
      const crossed = new Set();
      for (let t = 0; t <= 8; t++) {
        const b = el('button', { style: { minWidth: '42px', background: isBlack(t) ? '#111' : '#eee', color: isBlack(t) ? '#eee' : '#111', borderColor: '#777' } }, String(t));
        b.addEventListener('click', () => {
          crossed.has(t) ? crossed.delete(t) : crossed.add(t);
          b.style.opacity = crossed.has(t) ? 0.25 : 1;
          b.style.textDecoration = crossed.has(t) ? 'line-through' : 'none';
        });
        tracker.appendChild(b);
      }
      root.append(status, el('div', { class: 'muted' }, 'Your tiles'), hand,
        el('div', { class: 'muted', style: { marginTop: '12px' } }, 'Opponent tracker (click to cross out tiles they no longer hold)'), tracker,
        el('div', { class: 'muted', style: { marginTop: '12px' } }, 'Round log'), logBox);

      function aiLead() {
        const opts = [...ai];
        if (rng() < p.aiSkill) {
          // mix: sometimes a mid tile, sometimes a cheap probe
          const sorted = opts.slice().sort((a, b) => a - b);
          return rng.chance(0.5) ? sorted[Math.floor(sorted.length / 2)] : sorted[Math.floor(rng() * Math.min(3, sorted.length))];
        }
        return rng.pick(opts);
      }
      function aiFollow(myColorBlack) {
        const opts = [...ai].sort((a, b) => a - b);
        if (rng() >= p.aiSkill) return rng.pick(opts);
        const pool = myColorBlack ? [0, 2, 4, 6, 8] : [1, 3, 5, 7];
        const guess = rng.pick(pool); // AI's rough estimate of your tile
        const beat = opts.find((t) => t > guess);
        // only commit a winner if it is not wildly expensive
        if (beat != null && beat - guess <= 3) return beat;
        return opts[0];
      }
      function paint() {
        status.innerHTML = 'Round <b>' + Math.min(round, 9) + '</b>/9 · You <b>' + myWins + '</b> – <b>' + aiWins + '</b> AI · ' +
          (done ? 'Game over' : leader === 'you' ? 'You lead: play any tile.' : 'AI led with a <b>' + colorName(aiTile) + '</b> tile. Your reply?');
        hand.innerHTML = '';
        for (let t = 0; t <= 8; t++) {
          hand.appendChild(el('button', {
            disabled: done || !mine.has(t),
            style: { minWidth: '46px', fontSize: '18px', background: isBlack(t) ? '#111' : '#eee', color: isBlack(t) ? '#eee' : '#111', borderColor: '#777' },
            onclick: () => play(t),
          }, String(t)));
        }
      }
      function startRound() {
        if (round > 9 || myWins >= 5 || aiWins >= 5 || mine.size === 0) return finish();
        if (leader === 'ai') { aiTile = aiLead(); }
        paint();
      }
      function play(t) {
        if (done || !mine.has(t)) return;
        let a;
        if (leader === 'you') a = aiFollow(isBlack(t));
        else a = aiTile;
        mine.delete(t); ai.delete(a); aiPlayed.push(a);
        isBlack(t) ? youLeft.black-- : youLeft.white--;
        const res = t > a ? 'you' : a > t ? 'ai' : 'tie';
        if (res === 'you') myWins++; else if (res === 'ai') aiWins++;
        logBox.append(el('div', { class: res === 'you' ? 'good' : res === 'ai' ? 'bad' : 'muted' },
          'R' + round + ': ' + (leader === 'you' ? 'you led ' : 'AI led ') + '· you played ' + t + ' (' + colorName(t) + '), AI played ' + colorName(a) +
          ' → ' + (res === 'tie' ? 'tie' : res === 'you' ? 'you win' : 'AI wins')));
        if (res !== 'tie') leader = res;
        round++;
        aiTile = null;
        startRound();
      }
      function finish() {
        if (done) return;
        done = true;
        paint();
        ctx.report({ solved: myWins > aiWins, score: myWins - aiWins,
          detail: 'AI played, in order: <b>' + aiPlayed.join(', ') + '</b>. Replay the log against this list to see which clues you could have used.' });
      }
      startRound();
    },
  });
})();
