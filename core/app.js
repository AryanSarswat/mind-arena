/* Mind Arena app shell: loads plugins listed in games/registry.js, routes by
 * URL hash (#/<game-id>?seed=123&level=medium), tracks local stats, and owns the
 * shared UI: theme, mobile nav, keyboard shortcuts, result banner. */
(function () {
  'use strict';
  const MA = window.MindArena;
  const { el } = MA.util;
  const STATS_KEY = 'mind-arena-stats-v1';
  const THEME_KEY = 'mind-arena-theme';
  let cleanup = null;
  let activeSkill = null;
  let firstRoute = true;
  let current = null; // { game, level, seed, banner, rulesEl }

  // ---------- plugin loading (script tags work on file:// as well as http) ----------
  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve(true);
      s.onerror = () => { console.error('Failed to load', src); resolve(false); };
      document.body.appendChild(s);
    });
  }

  async function boot() {
    initTheme();
    initNav();
    initShortcuts();
    for (const id of MA.manifest) {
      try { await loadScript('games/' + id + '.js'); }
      catch (e) { console.error(e); }
    }
    // keep manifest order
    MA.games.sort((a, b) => MA.manifest.indexOf(a.id) - MA.manifest.indexOf(b.id));
    renderFilter();
    renderList();
    window.addEventListener('hashchange', route);
    route();
  }

  // ---------- theme: system → light → dark ----------
  function initTheme() {
    const btn = document.getElementById('theme-toggle');
    const label = document.getElementById('theme-label');
    const icon = document.getElementById('theme-icon');
    const order = ['system', 'light', 'dark'];
    const read = () => { try { return localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { return 'system'; } };
    const apply = (mode) => {
      if (mode === 'system') delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = mode;
      const names = { system: 'Theme: system', light: 'Theme: paper', dark: 'Theme: chalkboard' };
      label.textContent = names[mode];
      // half disc = follow the system, empty = paper (light), full = chalkboard (dark)
      icon.setAttribute('d', { system: 'M9 1.5a7.5 7.5 0 0 1 0 15z', light: 'M9 9z', dark: 'M9 1.5a7.5 7.5 0 0 1 0 15a7.5 7.5 0 0 1 0-15z' }[mode]);
      btn.setAttribute('aria-label', names[mode] + '. Click to change.');
    };
    apply(read());
    btn.addEventListener('click', () => {
      const next = order[(order.indexOf(read()) + 1) % order.length];
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
      apply(next);
    });
  }

  // ---------- mobile nav drawer ----------
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    document.getElementById('nav-toggle').setAttribute('aria-expanded', String(open));
  }
  function initNav() {
    const toggle = document.getElementById('nav-toggle');
    toggle.addEventListener('click', () => {
      const open = !document.body.classList.contains('nav-open');
      setNav(open);
      if (open) { const a = document.querySelector('#game-list a'); if (a) a.focus(); }
    });
  }

  // ---------- keyboard shortcuts ----------
  function initShortcuts() {
    const dlg = document.getElementById('shortcuts');
    const openDlg = () => { if (dlg.showModal && !dlg.open) dlg.showModal(); };
    document.getElementById('shortcuts-btn').addEventListener('click', openDlg);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
        setNav(false); document.getElementById('nav-toggle').focus(); return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (dlg.open) return;
      if (e.key === '?') { e.preventDefault(); openDlg(); return; }
      if (e.key === 'g' || e.key === 'G') { location.hash = '#'; return; }
      if (!current) return;
      const { game } = current;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); go(game, current.level, MA.randomSeed(), 'new'); }
      else if (/^[1-9]$/.test(e.key) && game.levels[+e.key - 1]) { go(game, game.levels[+e.key - 1], MA.randomSeed(), 'level-' + game.levels[+e.key - 1]); }
      else if ((e.key === 'h' || e.key === 'H') && current.rulesEl) { current.rulesEl.open = !current.rulesEl.open; }
    });
  }

  // ---------- stats ----------
  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveResult(gameId, level, result, ms) {
    const all = loadStats();
    const s = all[gameId] || (all[gameId] = { played: 0, solved: 0, best: {} });
    s.played++;
    let newBest = false;
    if (result.solved) {
      s.solved++;
      if (!s.best[level] || ms < s.best[level]) { newBest = !!s.best[level]; s.best[level] = ms; }
    }
    try { localStorage.setItem(STATS_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
    return Object.assign({ newBest }, s);
  }
  const fmtTime = (ms) => {
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const statsText = (s, level) => s ? 'Played ' + s.played + ', solved ' + s.solved +
    (s.best[level] ? '. Best ' + level + ' time ' + fmtTime(s.best[level]) + '.' : '.') : '';
  const skillNames = (g) => g.skills.map((s) => MA.SKILLS[s] || s);
  const visibleGames = () => MA.games.filter((g) => !activeSkill || g.skills.includes(activeSkill));

  // ---------- sidebar ----------
  function renderFilter() {
    const box = document.getElementById('skill-filter');
    box.innerHTML = '';
    const used = new Set(MA.games.flatMap((g) => g.skills));
    for (const [k, label] of Object.entries(MA.SKILLS)) {
      if (!used.has(k)) continue;
      box.appendChild(el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(activeSkill === k), 'data-fk': 'chip-' + k,
        onclick: () => {
          activeSkill = activeSkill === k ? null : k;
          renderFilter(); renderList();
          if (!parseHash().id) renderHome();
          const again = box.querySelector('[data-fk="chip-' + k + '"]'); if (again) again.focus();
        },
      }, label));
    }
  }

  function renderList() {
    const ul = document.getElementById('game-list');
    ul.innerHTML = '';
    const stats = loadStats();
    const cur = parseHash().id;
    for (const g of visibleGames()) {
      const st = stats[g.id];
      ul.appendChild(el('li', null, el('a', {
        href: '#/' + g.id, 'aria-current': g.id === cur ? 'page' : null,
        onclick: () => setNav(false),
      },
      el('span', null, g.title),
      st && st.solved ? el('span', { class: 'solved-count', title: 'Puzzles solved' }, '✓ ' + st.solved) : null,
      el('small', null, skillNames(g).join(', ')))));
    }
  }

  // ---------- routing ----------
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [id, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    return { id: id || null, seed: params.get('seed'), level: params.get('level') };
  }

  let pendingFocus = null;
  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const { id, seed, level } = parseHash();
    const game = MA.games.find((g) => g.id === id);
    renderList();
    setNav(false);
    if (!game) {
      current = null;
      renderHome();
      finishRoute(null);
      return;
    }
    const lvl = game.levels.includes(level) ? level : (game.defaultLevel || game.levels[Math.min(1, game.levels.length - 1)]);
    const sd = seed && /^\d+$/.test(seed) ? parseInt(seed, 10) : null;
    if (!sd || lvl !== level) {
      history.replaceState(null, '', '#/' + game.id + '?level=' + lvl + '&seed=' + (sd || MA.randomSeed()));
      return route();
    }
    renderGame(game, lvl, sd);
    finishRoute(game);
  }

  // Keep keyboard users oriented after the main area is rebuilt.
  function finishRoute(game) {
    const main = document.getElementById('main');
    const fk = pendingFocus;
    pendingFocus = null;
    if (firstRoute) { firstRoute = false; return; }
    const again = fk && main.querySelector('[data-fk="' + fk + '"]');
    if (again) again.focus();
    else { const h = main.querySelector('h1'); if (h) h.focus(); }
    if (!game) window.scrollTo(0, 0);
  }

  function go(game, level, seed, focusKey) {
    pendingFocus = focusKey || null;
    location.hash = '#/' + game.id + '?level=' + level + '&seed=' + seed;
  }

  function renderHome() {
    const main = document.getElementById('main');
    main.innerHTML = '';
    const stats = loadStats();
    const games = visibleGames();
    const totalSolved = MA.games.reduce((n, g) => n + ((stats[g.id] && stats[g.id].solved) || 0), 0);
    main.append(
      el('section', { class: 'hero' },
        el('h1', { tabindex: '-1' }, 'Practise the thinking behind strategy game shows'),
        el('p', null,
          'Each game deals a new puzzle every time, with easy to hard levels. ' +
          (totalSolved ? 'You have solved ' + totalSolved + ' so far on this device.' : 'Your progress stays on this device.')),
        el('div', { class: 'row' },
          el('button', {
            type: 'button', class: 'primary', 'data-fk': 'random',
            onclick: () => { const pool = games.length ? games : MA.games; const g = pool[Math.floor(Math.random() * pool.length)]; location.hash = '#/' + g.id; },
          }, 'Play a random game'),
          el('span', { class: 'muted' }, 'Press ', el('span', { class: 'kbd' }, '?'), ' for keyboard shortcuts'))),
      el('h2', { class: 'visually-hidden' }, activeSkill ? 'Games for ' + MA.SKILLS[activeSkill] : 'All games'));
    if (!games.length) { main.append(el('p', { class: 'empty' }, 'No games train this skill yet. Clear the filter to see all games.')); return; }
    const list = el('ul', { class: 'index' });
    for (const g of games) {
      const st = stats[g.id];
      list.appendChild(el('li', null, el('a', { href: '#/' + g.id },
        el('strong', null, g.title),
        el('span', { class: 'progress' }, st && st.solved ? [el('b', null, String(st.solved)), 'solved'] : 'Not played yet'),
        el('p', null, g.summary),
        el('div', { class: 'tags' }, skillNames(g).map((s) => el('span', { class: 'badge' }, s))))));
    }
    main.appendChild(list);
  }

  function renderGame(game, level, seed) {
    const main = document.getElementById('main');
    main.innerHTML = '';
    const rng = MA.makeRng(seed);
    let puzzle;
    try { puzzle = game.generate(rng, level); }
    catch (e) {
      main.appendChild(el('div', { class: 'banner bad show', role: 'alert' }, 'Generator error: ' + e.message));
      throw e;
    }
    const started = Date.now();
    let reported = false;

    const banner = el('div', { class: 'banner', role: 'status', 'aria-live': 'polite' });
    const status = el('div', { class: 'status', role: 'status', 'aria-live': 'polite' });
    const stage = el('div', { class: 'stage', role: 'region', 'aria-label': 'Puzzle board' });
    const statsLine = el('div', { class: 'stats' }, statsText(loadStats()[game.id], level));
    const st = loadStats()[game.id];

    const levelGroup = el('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Level' },
      game.levels.map((l, i) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(l === level), tabindex: l === level ? '0' : '-1',
        'data-fk': 'level-' + l, title: 'Level ' + l + ' (key ' + (i + 1) + ')',
        onclick: () => { if (l !== level) go(game, l, MA.randomSeed(), 'level-' + l); },
        onkeydown: (e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          const nl = game.levels[(game.levels.indexOf(level) + d + game.levels.length) % game.levels.length];
          go(game, nl, MA.randomSeed(), 'level-' + nl);
        },
      }, l)));
    const rulesEl = el('details', { class: 'rules', open: !(st && st.played > 2) },
      el('summary', null, 'How to play'), el('div', { html: game.rules }));

    main.append(
      el('div', { class: 'game-head' },
        el('h1', { tabindex: '-1' }, game.title),
        el('div', { class: 'meta' }, 'Inspired by ', game.inspiredBy.map((x) => x.show + ' (' + x.game + ')').join('; '))),
      el('div', { class: 'meta' }, skillNames(game).map((s) => el('span', { class: 'badge' }, s))),
      el('div', { class: 'toolbar' },
        el('button', { type: 'button', class: 'primary', 'data-fk': 'new', onclick: () => go(game, level, MA.randomSeed(), 'new') },
          'New puzzle', el('span', { class: 'kbd', 'aria-hidden': 'true' }, 'N')),
        levelGroup,
        el('button', {
          type: 'button', class: 'ghost seed-btn', title: 'Copy a link that reproduces this exact puzzle',
          onclick: () => {
            const done = () => setStatus('Link copied. The same seed always deals the same puzzle.');
            if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, () => setStatus('Copy failed. The link is in the address bar.'));
            else setStatus('Copy this page address to share the puzzle.');
          },
        }, 'Copy link · seed ' + seed)),
      rulesEl, stage, status, banner, statsLine);

    function setStatus(text) { status.textContent = text || ''; }
    const ctx = {
      level,
      seed,
      // runtime randomness (AI moves, timings) that stays reproducible for a seed
      rng: MA.makeRng(seed ^ 0x9e3779b9),
      util: MA.util,
      el,
      setStatus,
      elapsed: () => Date.now() - started,
      newPuzzle: () => go(game, level, MA.randomSeed(), 'new'),
      report(result) {
        if (reported) return;
        reported = true;
        const ms = Date.now() - started;
        const s = saveResult(game.id, level, result, ms);
        banner.className = 'banner show ' + (result.solved ? 'good' : 'bad');
        banner.innerHTML = '';
        const next = el('button', { type: 'button', class: 'primary', onclick: ctx.newPuzzle }, 'Next puzzle');
        banner.append(
          el('div', { class: 'stamp', 'aria-hidden': 'true' }, result.solved ? 'Solved' : 'Missed'),
          el('div', { class: 'result-text' },
            el('strong', null, result.solved ? 'Solved' : 'Not this time'),
            ' in ' + fmtTime(ms) + (result.score != null ? ', score ' + result.score : '') + '. ',
            s.newBest ? el('strong', null, 'New best ' + level + ' time. ') : '',
            result.detail ? el('span', { html: result.detail }) : ''),
          next);
        statsLine.textContent = statsText(s, level);
        renderList();
        // Move focus to "Next puzzle" unless the player is mid-typing elsewhere on purpose.
        const a = document.activeElement;
        if (!a || a === document.body || stage.contains(a) || a.disabled) next.focus({ preventScroll: true });
        banner.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      },
      info(html) {
        banner.className = 'banner show info';
        banner.innerHTML = html;
      },
    };
    current = { game, level, seed, banner, rulesEl };
    const ret = game.render(stage, puzzle, ctx);
    cleanup = typeof ret === 'function' ? ret : null;
  }

  boot();
})();
