/* Mind Arena app shell: loads plugins listed in games/registry.js, routes by
 * URL hash (#/<game-id>?seed=123&level=medium), tracks local stats. */
(function () {
  'use strict';
  const MA = window.MindArena;
  const { el } = MA.util;
  const STATS_KEY = 'mind-arena-stats-v1';
  let cleanup = null;
  let activeSkill = null;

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

  // ---------- stats ----------
  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveResult(gameId, level, result, ms) {
    const all = loadStats();
    const s = all[gameId] || (all[gameId] = { played: 0, solved: 0, best: {} });
    s.played++;
    if (result.solved) {
      s.solved++;
      if (!s.best[level] || ms < s.best[level]) s.best[level] = ms;
    }
    try { localStorage.setItem(STATS_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
    return s;
  }
  const fmtTime = (ms) => {
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  // ---------- sidebar ----------
  function renderFilter() {
    const box = document.getElementById('skill-filter');
    box.innerHTML = '';
    const used = new Set(MA.games.flatMap((g) => g.skills));
    const mk = (key, label) => el('button', {
      class: 'chip' + (activeSkill === key ? ' on' : ''),
      onclick: () => { activeSkill = activeSkill === key ? null : key; renderFilter(); renderList(); },
    }, label);
    for (const [k, label] of Object.entries(MA.SKILLS)) if (used.has(k)) box.appendChild(mk(k, label));
  }

  function renderList() {
    const ul = document.getElementById('game-list');
    ul.innerHTML = '';
    const stats = loadStats();
    const current = parseHash().id;
    for (const g of MA.games) {
      if (activeSkill && !g.skills.includes(activeSkill)) continue;
      const st = stats[g.id];
      ul.appendChild(el('li', null, el('a', { href: '#/' + g.id, class: g.id === current ? 'active' : '' },
        g.title, el('small', null, g.skills.map((s) => MA.SKILLS[s] || s).join(' · ') + (st ? ' · solved ' + st.solved : '')))));
    }
  }

  // ---------- routing ----------
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [id, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    return { id: id || null, seed: params.get('seed'), level: params.get('level') };
  }

  function route() {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const { id, seed, level } = parseHash();
    const game = MA.games.find((g) => g.id === id);
    renderList();
    if (!game) return renderHome();
    const lvl = game.levels.includes(level) ? level : (game.defaultLevel || game.levels[Math.min(1, game.levels.length - 1)]);
    const sd = seed && /^\d+$/.test(seed) ? parseInt(seed, 10) : null;
    if (!sd || lvl !== level) {
      history.replaceState(null, '', '#/' + game.id + '?level=' + lvl + '&seed=' + (sd || MA.randomSeed()));
      return route();
    }
    renderGame(game, lvl, sd);
  }

  function go(game, level, seed) {
    location.hash = '#/' + game.id + '?level=' + level + '&seed=' + seed;
  }

  function renderHome() {
    const main = document.getElementById('main');
    main.innerHTML = '';
    main.appendChild(el('h1', null, 'Pick a game'));
    main.appendChild(el('p', { class: 'meta' },
      'Every game is a generator: press New puzzle for fresh values, shapes and patterns. ' +
      'Mechanics are inspired by reasoning game shows; all code and names here are original.'));
    const grid = el('div', { class: 'home-grid' });
    for (const g of MA.games) {
      if (activeSkill && !g.skills.includes(activeSkill)) continue;
      grid.appendChild(el('a', { class: 'card', href: '#/' + g.id },
        el('strong', null, g.title),
        el('p', null, g.summary),
        el('div', null, g.skills.map((s) => el('span', { class: 'badge' }, MA.SKILLS[s] || s)))));
    }
    main.appendChild(grid);
  }

  function renderGame(game, level, seed) {
    const main = document.getElementById('main');
    main.innerHTML = '';
    const rng = MA.makeRng(seed);
    let puzzle;
    try { puzzle = game.generate(rng, level); }
    catch (e) {
      main.appendChild(el('div', { class: 'banner bad show' }, 'Generator error: ' + e.message));
      throw e;
    }
    const started = Date.now();
    let reported = false;

    const levelSel = el('select', { onchange: (e) => go(game, e.target.value, MA.randomSeed()) },
      game.levels.map((l) => el('option', { value: l, selected: l === level }, l)));
    const banner = el('div', { class: 'banner' });
    const status = el('div', { class: 'status' });
    const stage = el('div', { class: 'stage' });
    const statsLine = el('div', { class: 'stats' });
    const st = loadStats()[game.id];
    if (st) statsLine.textContent = 'Played ' + st.played + ', solved ' + st.solved +
      (st.best[level] ? ', best ' + level + ' time ' + fmtTime(st.best[level]) : '');

    main.append(
      el('h1', null, game.title),
      el('div', { class: 'meta' },
        game.skills.map((s) => el('span', { class: 'badge' }, MA.SKILLS[s] || s)),
        ' Inspired by: ', game.inspiredBy.map((x) => x.show + ' (' + x.game + ')').join('; ')),
      el('div', { class: 'controls' },
        el('button', { class: 'primary', onclick: () => go(game, level, MA.randomSeed()) }, 'New puzzle'),
        el('label', null, 'Level ', levelSel),
        el('button', { class: 'ghost', title: 'Copy a link that reproduces this exact puzzle',
          onclick: () => { navigator.clipboard && navigator.clipboard.writeText(location.href); setStatus('Link copied. Same seed = same puzzle.'); } },
        'Seed ' + seed)),
      el('details', { class: 'rules', open: !(st && st.played > 2) }, el('summary', null, 'How to play'), el('div', { html: game.rules })),
      stage, status, banner, statsLine);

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
      newPuzzle: () => go(game, level, MA.randomSeed()),
      report(result) {
        if (reported) return;
        reported = true;
        const ms = Date.now() - started;
        const s = saveResult(game.id, level, result, ms);
        banner.className = 'banner show ' + (result.solved ? 'good' : 'bad');
        banner.innerHTML = '';
        banner.append(
          el('strong', null, result.solved ? 'Solved' : 'Not this time'),
          ' in ' + fmtTime(ms) + (result.score != null ? ' · score ' + result.score : '') + '. ',
          result.detail ? el('span', { html: result.detail }) : '',
          ' ', el('button', { class: 'primary', onclick: ctx.newPuzzle }, 'Next puzzle'));
        statsLine.textContent = 'Played ' + s.played + ', solved ' + s.solved +
          (s.best[level] ? ', best ' + level + ' time ' + fmtTime(s.best[level]) : '');
        renderList();
      },
      info(html) {
        banner.className = 'banner show info';
        banner.innerHTML = html;
      },
    };
    const ret = game.render(stage, puzzle, ctx);
    cleanup = typeof ret === 'function' ? ret : null;
  }

  boot();
})();
