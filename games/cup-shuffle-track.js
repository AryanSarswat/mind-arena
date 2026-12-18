/* Cup Swap Tracker: watch marked balls get hidden under cups, follow the shuffle in your head, then name where each ball ended up.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // Levels change the thinking: more balls to hold at once, three-cup rotations, faster playback.
  const CFG = {
    easy: { cups: 4, balls: 1, moves: 5, rot: 0, ms: 900 },
    medium: { cups: 5, balls: 2, moves: 9, rot: 0, ms: 650 },
    hard: { cups: 6, balls: 3, moves: 13, rot: 0.3, ms: 450 },
  };
  const BALLS = [
    { name: 'A', color: '#e5484d' },
    { name: 'B', color: '#3e8ef7' },
    { name: 'C', color: '#2fb36b' },
  ];

  // A move is a cycle of positions: the cup at cyc[i] travels to cyc[i+1] (last wraps to first). Length 2 = swap.
  function applyToPositions(pos, move) {
    return pos.map((x) => {
      const i = move.indexOf(x);
      return i < 0 ? x : move[(i + 1) % move.length];
    });
  }

  // Simulate on cup contents (an independent method from tracking positions): contents[pos] = ball index or -1.
  function simulateContents(start, moves) {
    let cur = start.slice();
    moves.forEach((m) => {
      const next = cur.slice();
      m.forEach((from, i) => { next[m[(i + 1) % m.length]] = cur[from]; });
      cur = next;
    });
    return cur;
  }

  MA.register({
    id: 'cup-shuffle-track',
    title: 'Cup Swap Tracker',
    skills: ['memory', 'spatial'],
    inspiredBy: [{ show: 'The Genius', game: 'Memory/tracking matches (generic)' }],
    summary: 'Balls are hidden under cups, the cups are shuffled, and you must say where every ball ended up.',
    rules: `<p>Some cups hide coloured balls. Press <b>Cover &amp; shuffle</b> to hide them; the cups then trade places one move at a time.
      A move is usually a <b>swap</b> of two cups (both highlight), and on hard sometimes a <b>rotation</b> of three cups, each sliding into the next one's spot.
      When the shuffle stops, pick a ball chip and click the cup you think hides it. Place every ball, then press <b>Check</b>.
      You get one look at the start and one playback of the shuffle; when you check, every cup lifts to show the truth.</p>
      <p><b>Technique:</b> do not follow cups with your eyes. Keep a mapping such as "A is at 2, B is at 4" and update it only when a move touches
      one of your positions; most moves leave your balls alone. Say the mapping silently after each move, and chunk a rotation as "what was at X is now at Y".</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 200; attempt++) {
        const slots = rng.sample(Array.from({ length: cfg.cups }, (_, i) => i), cfg.balls);
        const start = Array(cfg.cups).fill(-1);
        slots.forEach((s, b) => { start[s] = b; });
        const moves = [];
        while (moves.length < cfg.moves) {
          let m;
          if (rng.chance(cfg.rot)) m = rng.sample(Array.from({ length: cfg.cups }, (_, i) => i), 3);
          else m = rng.sample(Array.from({ length: cfg.cups }, (_, i) => i), 2);
          const prev = moves[moves.length - 1];
          if (prev && prev.length === 2 && m.length === 2 && prev.slice().sort().join() === m.slice().sort().join()) continue; // undoes itself
          moves.push(m);
        }
        const end = simulateContents(start, moves);
        // every ball must finish somewhere new, and the first move should touch a ball or nothing is decided early
        const final = [];
        let ok = true;
        for (let b = 0; b < cfg.balls; b++) {
          const to = end.indexOf(b);
          final.push(to);
          if (to === slots[b]) ok = false;
        }
        if (!ok) continue;
        return { cups: cfg.cups, balls: cfg.balls, ms: cfg.ms, start: slots, moves, final };
      }
      throw new Error('could not generate a shuffle');
    },

    validate(p) {
      if (!p.moves.length) return 'no moves';
      // track each ball's position through the moves
      for (let b = 0; b < p.balls; b++) {
        let pos = [p.start[b]];
        p.moves.forEach((m) => { pos = applyToPositions(pos, m); });
        if (pos[0] !== p.final[b]) return 'ball ' + b + ' mismatch';
      }
      if (new Set(p.final).size !== p.balls) return 'balls share a cup';
      if (new Set(p.start).size !== p.balls) return 'balls start together';
      return true;
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const W = 76; // slot width in px
      const timers = [];
      let phase = 'look'; // look -> shuffle -> guess -> done
      let selected = null;
      const guess = Array(p.balls).fill(null); // ball -> cup position
      let cupPos = Array.from({ length: p.cups }, (_, i) => i); // cup id -> current position (cup id = start position)
      const ballAtCup = (id) => p.start.indexOf(id); // ball index hidden under cup id, or -1

      const track = el('div', { style: { position: 'relative', height: '110px', width: p.cups * W + 'px', margin: '14px auto' } });
      const cupEls = [];
      const ballOf = (b) => el('span', { style: { display: 'inline-block', width: '22px', height: '22px', borderRadius: '50%', background: BALLS[b].color, color: '#fff', fontWeight: 700, fontSize: '13px', lineHeight: '22px', textAlign: 'center' } }, BALLS[b].name);

      function place() {
        cupEls.forEach((c, id) => { c.style.transform = 'translateX(' + cupPos[id] * W + 'px)'; });
      }
      function lift(id, up) {
        const b = ballAtCup(id);
        const cup = cupEls[id];
        cup.firstChild.style.transform = up ? 'translateY(-34px)' : 'translateY(0)';
        cup.lastChild.style.visibility = up && b >= 0 ? 'visible' : 'hidden';
      }
      for (let id = 0; id < p.cups; id++) {
        const b = ballAtCup(id);
        const body = el('div', { style: { position: 'absolute', left: '8px', bottom: '8px', width: W - 16 + 'px', height: '58px', background: 'linear-gradient(#9aa4b2,#6b7686)', borderRadius: '8px 8px 14px 14px', transition: 'transform .3s', boxShadow: '0 2px 4px rgba(0,0,0,.35)', zIndex: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', fontSize: '12px', color: '#fff', paddingTop: '4px' } });
        const mark = el('div', { style: { position: 'absolute', left: W / 2 - 11 + 'px', bottom: '10px', visibility: 'hidden', zIndex: 1 } }, b >= 0 ? ballOf(b) : '');
        const cup = el('div', { style: { position: 'absolute', left: 0, top: 0, width: W + 'px', height: '100%', transition: 'transform .3s', cursor: 'pointer' }, onclick: () => cupClick(id) }, body, mark);
        cupEls.push(cup);
        track.appendChild(cup);
      }
      // static position labels under the track
      const labels = el('div', { style: { position: 'relative', height: '18px', width: p.cups * W + 'px', margin: '0 auto' } },
        ...Array.from({ length: p.cups }, (_, i) => el('div', { class: 'muted', style: { position: 'absolute', left: i * W + 'px', width: W + 'px', textAlign: 'center' } }, String(i + 1))));

      const chips = el('div', { class: 'row', style: { justifyContent: 'center' } });
      const startBtn = el('button', { class: 'primary', onclick: startShuffle }, 'Cover & shuffle');
      const checkBtn = el('button', { class: 'primary', onclick: check }, 'Check');
      const progress = el('div', { class: 'muted', style: { textAlign: 'center', minHeight: '20px' } });
      const bar = el('div', { class: 'row', style: { justifyContent: 'center' } }, startBtn, checkBtn);

      function refresh() {
        chips.innerHTML = '';
        for (let b = 0; b < p.balls; b++) {
          const placed = guess[b] !== null;
          chips.appendChild(el('button', { class: selected === b ? 'tile sel' : 'tile', disabled: phase !== 'guess', onclick: () => { selected = b; refresh(); } },
            ballOf(b), placed ? ' → cup ' + (guess[b] + 1) : ' not placed'));
        }
        startBtn.style.display = phase === 'look' ? '' : 'none';
        checkBtn.style.display = phase === 'guess' ? '' : 'none';
        checkBtn.disabled = guess.some((g) => g === null);
        cupEls.forEach((c, id) => {
          const mine = guess.some((g) => g === cupPos[id]);
          c.firstChild.style.outline = phase === 'guess' && mine ? '3px solid #f5c542' : 'none';
        });
      }

      function cupClick(id) {
        if (phase !== 'guess') return;
        if (selected === null) { ctx.setStatus('Pick a ball chip first, then a cup.'); return; }
        const pos = cupPos[id];
        for (let b = 0; b < p.balls; b++) if (guess[b] === pos) guess[b] = null;
        guess[selected] = pos;
        selected = guess.findIndex((g) => g === null);
        if (selected < 0) selected = null;
        ctx.setStatus('');
        refresh();
      }

      function highlight(move, on) {
        move.forEach((pos) => {
          const id = cupPos.indexOf(pos);
          cupEls[id].firstChild.style.filter = on ? 'brightness(1.4)' : '';
        });
      }

      function startShuffle() {
        if (phase !== 'look') return;
        phase = 'shuffle';
        for (let id = 0; id < p.cups; id++) lift(id, false);
        refresh();
        runMoves(0, () => {
          phase = 'guess';
          selected = 0;
          progress.textContent = 'Shuffle finished. Where did each ball end up?';
          refresh();
        });
      }

      function runMoves(i, done, quick) {
        if (i >= p.moves.length) { timers.push(setTimeout(done, quick ? 200 : 300)); return; }
        const m = p.moves[i];
        progress.textContent = 'Move ' + (i + 1) + ' of ' + p.moves.length;
        highlight(m, true);
        const step = quick ? Math.max(250, p.ms / 2) : p.ms;
        timers.push(setTimeout(() => {
          cupPos = cupPos.map((x) => { const k = m.indexOf(x); return k < 0 ? x : m[(k + 1) % m.length]; });
          place();
          timers.push(setTimeout(() => { highlight(m, false); runMoves(i + 1, done, quick); }, step));
        }, 150));
      }

      function check() {
        if (phase !== 'guess' || guess.some((g) => g === null)) return;
        phase = 'done';
        const right = guess.filter((g, b) => g === p.final[b]).length;
        const ok = right === p.balls;
        for (let id = 0; id < p.cups; id++) lift(id, true);
        refresh();
        const where = p.final.map((f, b) => BALLS[b].name + ' → cup ' + (f + 1)).join(', ');
        const started = p.start.map((s, b) => BALLS[b].name + ' at cup ' + (s + 1)).join(', ');
        progress.textContent = '';
        ctx.report({
          solved: ok, score: ok ? p.balls * p.moves.length : right,
          detail: 'You placed ' + right + ' of ' + p.balls + ' correctly. Start: ' + started + '. Final: <b>' + where + '</b>. ' +
            'Of ' + p.moves.length + ' moves, only some touched your balls; updating the mapping on those moves alone is enough.',
        });
      }

      // initial reveal
      for (let id = 0; id < p.cups; id++) lift(id, true);
      place();
      root.append(
        el('div', { class: 'muted', style: { textAlign: 'center' } }, p.balls + ' ball(s), ' + p.cups + ' cups, ' + p.moves.length + ' moves. Memorise the starting cups (numbered 1-' + p.cups + ' left to right).'),
        track, labels, progress, el('div', { style: { height: '8px' } }), chips, el('div', { style: { height: '8px' } }), bar);
      refresh();
      return () => timers.forEach(clearTimeout);
    },
  });
})();
