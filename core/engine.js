/* Mind Arena core: plugin registry, seeded RNG, shared helpers.
 * Plain browser script (no modules) so index.html works from file:// too.
 * Also loadable in Node (tests/run.js) through a vm sandbox. */
(function (root) {
  'use strict';

  // ---------- Seeded RNG (mulberry32) ----------
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    const rng = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)); // inclusive
    rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
    rng.shuffle = (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    };
    rng.sample = (arr, k) => rng.shuffle(arr).slice(0, k);
    rng.chance = (p) => rng() < p;
    return rng;
  }

  function randomSeed() {
    return Math.floor(Math.random() * 1e9) + 1;
  }

  // ---------- Small DOM helpers ----------
  const NATIVE_INTERACTIVE = /^(a|button|input|select|textarea|summary|label|option|details)$/i;

  // Make a non-button element (div tile, SVG group) usable from the keyboard:
  // focusable, announced as a button, and Enter/Space trigger its click handler.
  function pressable(node, label) {
    if (node.__pressable) return node;
    node.__pressable = true;
    if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '0');
    if (!node.hasAttribute('role')) node.setAttribute('role', 'button');
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('keydown', (e) => {
      if (e.target !== node || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
    });
    return node;
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'html') node.innerHTML = v;
        else node.setAttribute(k, v === true ? '' : v);
      }
      if (typeof attrs.onclick === 'function' && !NATIVE_INTERACTIVE.test(tag)) pressable(node);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return node;
  }

  function svg(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    if (attrs && typeof attrs.onclick === 'function' && tag !== 'svg') pressable(node);
    for (const c of children.flat()) if (c) node.appendChild(c);
    return node;
  }

  // ---------- Arithmetic expression parser ----------
  // Accepts digits, + - * / x × ÷ and parentheses. Returns {value, numbers, ops}.
  // Throws Error with a readable message on bad input.
  function parseExpr(src) {
    const s = String(src).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/\d/.test(c)) {
        let j = i;
        while (j < s.length && /[\d.]/.test(s[j])) j++;
        tokens.push({ t: 'num', v: parseFloat(s.slice(i, j)), raw: s.slice(i, j) });
        i = j; continue;
      }
      if ('+-*/()'.includes(c)) { tokens.push({ t: c }); i++; continue; }
      throw new Error('Unexpected character "' + c + '"');
    }
    let p = 0;
    const numbers = [], ops = [];
    const peek = () => tokens[p];
    function primary() {
      const tk = tokens[p++];
      if (!tk) throw new Error('Expression ends too early');
      if (tk.t === 'num') { numbers.push(tk.v); return tk.v; }
      if (tk.t === '(') {
        const v = expr();
        if (!tokens[p] || tokens[p].t !== ')') throw new Error('Missing )');
        p++; return v;
      }
      throw new Error('Unexpected "' + tk.t + '"');
    }
    function term() {
      let v = primary();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = tokens[p++].t; ops.push(op);
        const r = primary();
        v = op === '*' ? v * r : v / r;
      }
      return v;
    }
    function expr() {
      let v = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = tokens[p++].t; ops.push(op);
        const r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    if (!tokens.length) throw new Error('Empty expression');
    const value = expr();
    if (p !== tokens.length) throw new Error('Unexpected "' + tokens[p].t + '"');
    return { value, numbers, ops, hasParens: tokens.some((t) => t.t === '(') };
  }

  function sameMultiset(a, b) {
    if (a.length !== b.length) return false;
    const x = a.slice().sort((m, n) => m - n), y = b.slice().sort((m, n) => m - n);
    return x.every((v, i) => Math.abs(v - y[i]) < 1e-9);
  }

  function permutations(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((v, i) => {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      for (const p of permutations(rest)) out.push([v].concat(p));
    });
    return out;
  }

  // ---------- Registry ----------
  const REQUIRED = ['id', 'title', 'skills', 'inspiredBy', 'summary', 'rules', 'levels', 'generate', 'render'];
  const games = [];

  function register(game) {
    for (const k of REQUIRED) {
      if (game[k] == null) throw new Error('Game "' + (game.id || '?') + '" is missing field: ' + k);
    }
    if (games.some((g) => g.id === game.id)) throw new Error('Duplicate game id: ' + game.id);
    games.push(game);
  }

  root.MindArena = {
    version: 1,
    games,
    register,
    makeRng,
    randomSeed,
    SKILLS: {
      'mental-math': 'Mental math',
      'pattern-recognition': 'Pattern recognition',
      'spatial': 'Spatial reasoning',
      'deduction': 'Deduction & inference',
      'memory': 'Working memory',
      'strategy': 'Strategy & game theory',
      'probability': 'Probability',
    },
    util: { el, svg, pressable, parseExpr, sameMultiset, permutations },
  };
})(typeof window !== 'undefined' ? window : globalThis);
