/* Hidden Card Ladder: cards arrive one at a time; place each in a slot of a rising row (or discard it). */
(function () {
  const MA = window.MindArena;

  // slots S, cards dealt N from a deck 1..M (no repeats), need = slots to fill to pass, tracker = show seen cards
  const CFG = {
    easy: { S: 5, N: 11, M: 20, need: 5, tracker: true },
    medium: { S: 6, N: 14, M: 40, need: 5, tracker: true },
    hard: { S: 8, N: 18, M: 60, need: 7, tracker: false },
  };

  // Longest strictly increasing subsequence length (hindsight optimum).
  function lis(seq) {
    const best = seq.map(() => 1);
    let m = 0;
    for (let i = 0; i < seq.length; i++) {
      for (let j = 0; j < i; j++) if (seq[j] < seq[i] && best[j] + 1 > best[i]) best[i] = best[j] + 1;
      m = Math.max(m, best[i]);
    }
    return m;
  }

  MA.register({
    id: 'number-sort-memory',
    title: 'Hidden Card Ladder',
    skills: ['probability', 'strategy'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Card/number ordering rounds (generic)' }],
    summary: 'Cards arrive one by one. Lock each into a slot of a rising row, or discard it, without knowing what comes next.',
    rules: `<p>A row of empty slots must end up <b>strictly increasing from left to right</b>. Cards come from a deck of the numbers
      <b>1 to M</b> (each exactly once); a random selection of them is dealt to you one at a time.</p>
      <p>For each card, either <b>place it in an empty slot</b> or <b>discard</b> it. A placement is final, and it must keep the row
      consistent: it has to fit between its filled neighbours. When the deal ends, your score is the number of filled slots.</p>
      <p>You pass by filling at least the required number of slots. On the hardest level the list of cards seen so far is hidden,
      so you must remember it.</p>
      <p><b>Technique:</b> a slot's "room" is the gap between its neighbours. Give each slot a target band (slot k of S should hold about
      k/(S+1) of the range) and place a card only if it sits near its band's centre; spend discards on cards that would waste room.
      Don't burn the middle slots early.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let tries = 0; tries < 500; tries++) {
        const deck = rng.sample(Array.from({ length: cfg.M }, (_, i) => i + 1), cfg.N);
        if (lis(deck) >= cfg.S) return { slots: cfg.S, max: cfg.M, need: cfg.need, tracker: cfg.tracker, deck, best: Math.min(cfg.S, lis(deck)) };
      }
      throw new Error('could not generate a ladder');
    },

    validate(p) {
      if (new Set(p.deck).size !== p.deck.length) return 'duplicate cards';
      if (p.deck.some((v) => v < 1 || v > p.max)) return 'card out of range';
      if (lis(p.deck) < p.slots) return 'row cannot be filled even with hindsight';
      if (p.need > p.slots || p.need < 1) return 'bad need';
      return p.best === Math.min(p.slots, lis(p.deck)) || 'best mismatch';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const slots = Array(p.slots).fill(null);
      let idx = 0, done = false;
      const card = el('div', { class: 'tile', style: { fontSize: '40px', fontWeight: 700, minWidth: '90px', textAlign: 'center', padding: '14px' } });
      const row = el('div', { class: 'row', style: { gap: '8px', margin: '14px 0' } });
      const seenBox = el('div', { class: 'muted', style: { marginTop: '10px' } });
      const info = el('div', { class: 'muted' });
      const discard = el('button', { onclick: () => advance() }, 'Discard');

      function fits(k, v) {
        for (let i = 0; i < k; i++) if (slots[i] !== null && slots[i] >= v) return false;
        for (let i = k + 1; i < p.slots; i++) if (slots[i] !== null && slots[i] <= v) return false;
        return true;
      }
      function draw() {
        const filled = slots.filter((x) => x !== null).length;
        card.textContent = idx < p.deck.length ? p.deck[idx] : '–';
        info.textContent = 'Card ' + Math.min(idx + 1, p.deck.length) + ' of ' + p.deck.length + ' · deck 1–' + p.max +
          ' · filled ' + filled + '/' + p.slots + ' (need ' + p.need + ')';
        seenBox.textContent = p.tracker ? 'Seen: ' + (p.deck.slice(0, idx).slice().sort((a, b) => a - b).join(', ') || 'none') : 'Seen cards are hidden on this level.';
        row.innerHTML = '';
        slots.forEach((v, k) => {
          row.appendChild(el('button', {
            class: 'tile', disabled: done || v !== null,
            style: { minWidth: '56px', minHeight: '56px', fontSize: '20px' },
            onclick: () => place(k),
          }, v === null ? '·' : String(v)));
        });
      }
      function place(k) {
        if (done || slots[k] !== null) return;
        const v = p.deck[idx];
        if (!fits(k, v)) { ctx.setStatus(v + ' does not fit in slot ' + (k + 1) + ': the row must stay increasing.'); return; }
        slots[k] = v;
        ctx.setStatus('');
        advance();
      }
      function advance() {
        if (done) return;
        idx++;
        const filled = slots.filter((x) => x !== null).length;
        if (idx >= p.deck.length || filled === p.slots) return finish();
        draw();
      }
      function finish() {
        done = true;
        discard.disabled = true;
        idx = Math.min(idx, p.deck.length);
        draw();
        const filled = slots.filter((x) => x !== null).length;
        ctx.report({
          solved: filled >= p.need, score: filled,
          detail: 'Filled ' + filled + '/' + p.slots + ' (needed ' + p.need + '). The deal was ' + p.deck.join(', ') +
            '; with hindsight all ' + p.best + ' slots could be filled.',
        });
      }

      root.append(el('div', { class: 'row', style: { alignItems: 'center', gap: '16px' } }, card, discard), row, info, seenBox);
      draw();
    },
  });
})();
