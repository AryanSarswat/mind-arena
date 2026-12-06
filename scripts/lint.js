#!/usr/bin/env node
/* Dependency-free lint for Mind Arena. Usage: node scripts/lint.js
 *  - syntax check of every JS file (node --check)
 *  - registry <-> games/ files <-> catalog consistency
 *  - plugin hygiene: no Math.random (use the seeded rng), no network calls, no leftover TODOs,
 *    no hard-coded surface colours (games must use theme variables)
 *  - catalog/README.md matches catalog.json
 *  - no tabs / trailing whitespace in source files */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const rel = (p) => path.relative(ROOT, p);
const problems = [];
const bad = (file, msg) => problems.push(rel(file) + ': ' + msg);

function walk(dir, exts, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

// 1. syntax
const jsFiles = walk(ROOT, ['.js']);
for (const f of jsFiles) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { bad(f, 'syntax error\n' + String(e.stderr || e.message).trim()); }
}

// 2. registry / files / catalog
const regSrc = fs.readFileSync(path.join(ROOT, 'games/registry.js'), 'utf8');
const manifest = [...regSrc.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
const gameFiles = fs.readdirSync(path.join(ROOT, 'games')).filter((f) => f.endsWith('.js') && f !== 'registry.js').map((f) => f.slice(0, -3));
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog/catalog.json'), 'utf8'));
const playable = new Map(catalog.games.filter((g) => g.status === 'playable').map((g) => [g.id, g]));
const dupes = manifest.filter((id, i) => manifest.indexOf(id) !== i);
if (dupes.length) bad(path.join(ROOT, 'games/registry.js'), 'duplicate ids: ' + dupes.join(', '));
for (const id of gameFiles) if (!manifest.includes(id)) bad(path.join(ROOT, 'games', id + '.js'), 'not listed in games/registry.js');
for (const id of manifest) {
  if (!gameFiles.includes(id)) bad(path.join(ROOT, 'games/registry.js'), 'lists "' + id + '" but games/' + id + '.js is missing');
  if (!playable.has(id)) bad(path.join(ROOT, 'catalog/catalog.json'), '"' + id + '" should have status "playable"');
}
for (const id of playable.keys()) if (!manifest.includes(id)) bad(path.join(ROOT, 'catalog/catalog.json'), '"' + id + '" is playable but not registered');
for (const g of playable.values()) if (/TODO/.test(JSON.stringify(g))) bad(path.join(ROOT, 'catalog/catalog.json'), '"' + g.id + '" still has TODO fields');

// 3. plugin hygiene
for (const id of gameFiles) {
  const f = path.join(ROOT, 'games', id + '.js');
  const s = fs.readFileSync(f, 'utf8');
  if (/Math\.random\s*\(/.test(s)) bad(f, 'uses Math.random(); use the seeded rng / ctx.rng so seeds reproduce puzzles');
  if (/\bfetch\s*\(|XMLHttpRequest|https?:\/\/(?!www\.w3\.org)/.test(s)) bad(f, 'must not load anything from the network');
  if (/TODO/.test(s)) bad(f, 'contains TODO placeholders from the template');
  const surf = s.match(/['"](#0b0d12|#1f2330|#2c3142|#171a23|#0f1117|#e6e8ef|#9097ab)['"]/i);
  if (surf) bad(f, 'hard-codes the surface colour ' + surf[1] + '; use a theme variable such as var(--cell), var(--well), var(--line) or var(--text) so light and dark themes both work');
  if (!new RegExp("id:\\s*'" + id + "'").test(s)) bad(f, "id must equal the file name ('" + id + "')");
}

// 4. generated catalog is fresh
const { render } = require('./build-catalog.js');
if (render().md !== fs.readFileSync(path.join(ROOT, 'catalog/README.md'), 'utf8')) {
  bad(path.join(ROOT, 'catalog/README.md'), 'out of date: run `make catalog`');
}

// 5. whitespace
for (const f of walk(ROOT, ['.js', '.css', '.html', '.md', '.yml', '.json']).concat([path.join(ROOT, 'Makefile')])) {
  if (!fs.existsSync(f)) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, i) => {
    if (/[ \t]+$/.test(l)) bad(f, 'line ' + (i + 1) + ': trailing whitespace');
    if (/\t/.test(l) && !f.endsWith('Makefile')) bad(f, 'line ' + (i + 1) + ': tab character');
  });
}

if (problems.length) {
  console.error(problems.map((p) => '✗ ' + p).join('\n'));
  console.error('\n' + problems.length + ' lint problem(s)');
  process.exit(1);
}
console.log('Lint passed (' + jsFiles.length + ' JS files, ' + manifest.length + ' games).');
