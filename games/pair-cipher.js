/* Letter Swap Cipher: decode a short message hidden by a random one-to-one letter substitution.
 * See docs/PLUGIN_FORMAT.md for the plugin contract. */
(function () {
  const MA = window.MindArena;

  // words: message length; reveal: starting free letters; hints: hint tokens; bank: shown word-bank size (0 = hidden); freq: show frequency table
  const CFG = {
    easy: { words: 3, reveal: 3, hints: 3, bank: 12, freq: true },
    medium: { words: 4, reveal: 1, hints: 2, bank: 0, freq: true },
    hard: { words: 5, reveal: 0, hints: 1, bank: 0, freq: false },
  };
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // The vocabulary every message is drawn from (and the only words a valid decoding may use).
  const DICT = ('THE AND FOR NOT BUT ARE WITH THAT FROM HAVE WILL YOUR WHEN THEY BEEN SOME TIME ONLY OVER ' +
    'THINK PLAYER CLEVER SECRET HIDDEN BRIDGE PUZZLE LETTER NUMBER ANSWER WINNER ESCAPE SHADOW MIRROR TOKEN ' +
    'GAME ROOM DOOR KEY CODE MOVE TRAP RISK PLAN TEAM RULE TURN CARD DICE COIN LOCK CHAIN ' +
    'BEAT FOLLOW GUESS REVEAL BETRAY TRUST BLUFF OFFER SOLVE LOGIC FOCUS QUIET SWIFT STEADY ' +
    'MASTER BOARD ROUND POINT SCORE LEVEL STONE FLAME STORM RIVER GLASS WHEEL HAPPY LUCKY ' +
    'CAREFUL PATTERN PRIZE VOTE DEAL FAIR BOLD CALM WISE FAST SLOW WEIGH PICK HOLD WAIT').split(' ');

  const pat = (w) => { const m = {}; let n = 0; return [...w].map((c) => (m[c] === undefined ? (m[c] = n++) : m[c])).join(','); };
  const BY_LEN = {};
  DICT.forEach((w) => { (BY_LEN[w.length] = BY_LEN[w.length] || []).push(w); });

  // Count (up to `cap`) mappings cipher->plain consistent with the revealed letters and a vocabulary decoding of every word.
  function countSolutions(cipherWords, revealed, cap) {
    const words = [...new Set(cipherWords)];
    const cands = words.map((cw) => (BY_LEN[cw.length] || []).filter((w) => pat(w) === pat(cw)));
    const order = words.map((_, i) => i).sort((a, b) => cands[a].length - cands[b].length);
    const fwd = {}, bwd = {};
    let count = 0;
    const bind = (c, p, undo) => {
      if (fwd[c] !== undefined) return fwd[c] === p;
      if (bwd[p] !== undefined) return false;
      fwd[c] = p; bwd[p] = c; undo.push(c); return true;
    };
    const unbind = (undo) => { undo.forEach((c) => { delete bwd[fwd[c]]; delete fwd[c]; }); };
    const base = [];
    for (const c of Object.keys(revealed)) if (!bind(c, revealed[c], base)) return 0;
    function go(k) {
      if (count >= cap) return;
      if (k === order.length) { count++; return; }
      const cw = words[order[k]];
      for (const w of cands[order[k]]) {
        const undo = [];
        let ok = true;
        for (let i = 0; i < cw.length && ok; i++) ok = bind(cw[i], w[i], undo);
        if (ok) go(k + 1);
        unbind(undo);
        if (count >= cap) return;
      }
    }
    go(0);
    return count;
  }

  function encode(plain, key) { return [...plain].map((c) => (c === ' ' ? ' ' : key[c])).join(''); }

  MA.register({
    id: 'pair-cipher',
    title: 'Letter Swap Cipher',
    skills: ['pattern-recognition', 'deduction'],
    inspiredBy: [{ show: "The Devil's Plan", game: 'Code and cipher rounds (generic)' }],
    summary: 'Every letter of a short message was swapped for another one. Crack the substitution from word shapes and a few clues.',
    rules: `<p>A message was scrambled by a <b>letter swap</b>: each letter of the alphabet was replaced by one other letter, always the same one,
      and no two letters share a replacement. Spaces were left alone. Click a box under a coded letter and type what you think it stands for;
      every copy of that coded letter updates at once. Some letters start revealed (shown in gold).</p>
      <p>The message only uses ordinary words from a fixed vocabulary, and exactly one decoding fits. On easy that vocabulary subset is listed as a word bank.
      You have a few <b>hint tokens</b>; each reveals one more letter but lowers your score. Press <b>Submit</b> when you are sure; one attempt per puzzle.</p>
      <p><b>Technique:</b> look at word <i>shapes</i> first: a word like ABCCD has a double letter in the middle, and two words with the same
      shape can often be told apart by their length or where letters recur. Use the frequency table for likely vowels, lock in a word, and let its letters
      cut down the options for every other word that shares them. Always check that two coded letters never decode to the same letter.</p>`,
    levels: ['easy', 'medium', 'hard'],
    defaultLevel: 'medium',

    generate(rng, level) {
      const cfg = CFG[level];
      for (let attempt = 0; attempt < 400; attempt++) {
        // random derangement of the alphabet: plain -> cipher
        let perm;
        do { perm = rng.shuffle(ABC.split('')); } while (perm.some((c, i) => c === ABC[i]));
        const key = {};
        ABC.split('').forEach((c, i) => { key[c] = perm[i]; });
        const chosen = rng.sample(DICT, cfg.words);
        const plain = chosen.join(' ');
        const cipher = encode(plain, key);
        const letters = [...new Set(plain.replace(/ /g, ''))];
        const extra = Math.floor(attempt / 40); // relax if uniqueness is hard to reach
        const nReveal = Math.min(letters.length - 1, cfg.reveal + extra);
        const revealed = {};
        rng.sample(letters, nReveal).forEach((p) => { revealed[key[p]] = p; });
        if (countSolutions(cipher.split(' '), revealed, 2) !== 1) continue;
        let bank = null;
        if (cfg.bank) {
          const decoys = rng.sample(DICT.filter((w) => !chosen.includes(w)), cfg.bank - chosen.length);
          bank = rng.shuffle(chosen.concat(decoys)).sort();
        }
        return { cipher, plain, revealed, hints: cfg.hints, bank, freq: cfg.freq };
      }
      throw new Error('could not generate a unique cipher');
    },

    validate(p) {
      const cw = p.cipher.split(' ');
      const pw = p.plain.split(' ');
      if (cw.length !== pw.length) return 'word count mismatch';
      const fwd = {}, bwd = {};
      for (let i = 0; i < cw.length; i++) {
        if (cw[i].length !== pw[i].length) return 'length mismatch';
        if (!DICT.includes(pw[i])) return 'word not in vocabulary: ' + pw[i];
        for (let j = 0; j < cw[i].length; j++) {
          const c = cw[i][j], q = pw[i][j];
          if ((fwd[c] !== undefined && fwd[c] !== q) || (bwd[q] !== undefined && bwd[q] !== c)) return 'not a one-to-one substitution';
          fwd[c] = q; bwd[q] = c;
        }
      }
      for (const c of Object.keys(p.revealed)) if (fwd[c] !== p.revealed[c]) return 'wrong revealed letter';
      return countSolutions(cw, p.revealed, 2) === 1 || 'decoding is not unique';
    },

    render(root, p, ctx) {
      const { el } = ctx;
      const guess = Object.assign({}, p.revealed); // cipher letter -> plain letter
      const fixed = new Set(Object.keys(p.revealed));
      const truth = {};
      for (let i = 0; i < p.cipher.length; i++) if (p.cipher[i] !== ' ') truth[p.cipher[i]] = p.plain[i];
      let hintsLeft = p.hints, hintsUsed = 0, done = false;
      const inputs = []; // {c, input}
      const hintBtn = el('button', null, '');
      const counts = {};
      for (const c of p.cipher) if (c !== ' ') counts[c] = (counts[c] || 0) + 1;

      function refresh() {
        inputs.forEach(({ c, input }) => {
          const g = guess[c] || '';
          if (input.value !== g) input.value = g;
          input.classList.toggle('sel', fixed.has(c));
        });
        hintBtn.textContent = 'Hint (' + hintsLeft + ' left)';
        hintBtn.disabled = done || hintsLeft <= 0 || Object.keys(truth).every((c) => guess[c] === truth[c]);
        // flag coded letters that share a guess
        const seen = {};
        Object.keys(guess).forEach((c) => { if (guess[c]) (seen[guess[c]] = seen[guess[c]] || []).push(c); });
        inputs.forEach(({ c, input }) => { input.style.borderColor = guess[c] && seen[guess[c]].length > 1 ? '#d33' : ''; });
        const used = Object.keys(guess).filter((c) => guess[c]).length;
        ctx.setStatus(used + ' of ' + Object.keys(truth).length + ' coded letters assigned.');
      }
      function setLetter(c, v) {
        if (done || fixed.has(c)) return refresh();
        v = (v || '').toUpperCase().replace(/[^A-Z]/g, '').slice(-1);
        if (v) guess[c] = v; else delete guess[c];
        refresh();
      }
      function hint() {
        if (done || hintsLeft <= 0) return;
        // reveal the most frequent still-unknown coded letter
        const open = Object.keys(truth).filter((c) => guess[c] !== truth[c]).sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1));
        if (!open.length) return;
        guess[open[0]] = truth[open[0]]; fixed.add(open[0]);
        // anything else that wrongly claimed this plain letter is cleared
        Object.keys(guess).forEach((c) => { if (c !== open[0] && guess[c] === truth[open[0]]) delete guess[c]; });
        hintsLeft--; hintsUsed++;
        refresh();
      }
      function submit() {
        if (done) return;
        const missing = Object.keys(truth).filter((c) => !guess[c]);
        if (missing.length) { ctx.setStatus('Fill every coded letter first (' + missing.length + ' empty).'); return; }
        done = true;
        const wrong = Object.keys(truth).filter((c) => guess[c] !== truth[c]).length;
        const ok = wrong === 0;
        inputs.forEach(({ input }) => { input.disabled = true; });
        ctx.report({
          solved: ok, score: ok ? Math.max(1, 3 - hintsUsed) : 0,
          detail: 'The message was <b>' + p.plain + '</b>.' + (ok ? '' : ' ' + wrong + ' coded letter(s) were wrong.') +
            ' You used ' + hintsUsed + ' hint(s). Shapes like ' + p.cipher.split(' ').sort((a, b) => b.length - a.length)[0] +
            ' (the longest word) are the best place to start.',
        });
        refresh();
      }

      const wordEls = p.cipher.split(' ').map((w) => el('div', { style: { display: 'flex', gap: '4px', margin: '8px 14px 8px 0' } },
        ...[...w].map((c) => {
          const input = el('input', {
            type: 'text', maxlength: '1', autocomplete: 'off',
            style: { width: '34px', textAlign: 'center', fontSize: '18px', textTransform: 'uppercase' },
            oninput: (e) => setLetter(c, e.target.value),
            onfocus: (e) => e.target.select(),
          });
          inputs.push({ c, input });
          return el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' } },
            el('div', { style: { fontWeight: 700, fontSize: '22px', fontFamily: 'monospace' } }, c), input);
        })));

      const sortedFreq = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1));
      root.append(
        el('div', { class: 'muted' }, 'Coded message (type the real letter in each box):'),
        el('div', { class: 'row', style: { margin: '10px 0' } }, ...wordEls),
        p.freq ? el('div', { class: 'muted' }, 'Coded letter counts: ' + sortedFreq.map((c) => c + '×' + counts[c]).join('  ')) : el('div'),
        p.bank ? el('div', { style: { margin: '10px 0' } }, el('div', { class: 'muted' }, 'Word bank (the message uses only these words):'),
          el('div', { class: 'row' }, ...p.bank.map((w) => el('span', { class: 'tile', style: { padding: '2px 8px' } }, w)))) : el('div'),
        el('div', { class: 'row', style: { margin: '12px 0' } }, hintBtn, el('button', { class: 'primary', onclick: submit }, 'Submit')));
      hintBtn.onclick = hint;
      refresh();
    },
  });
})();
