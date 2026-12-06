#!/usr/bin/env node
/* Headless checks for every game plugin (no browser needed):
 *  - required metadata is present and well-formed
 *  - generate() works for every level across many seeds, is deterministic per seed,
 *    returns JSON-serialisable data, and passes the plugin's own validate()
 *  - every game in games/registry.js appears in catalog/catalog.json
 * Usage: node tests/run.js [game-id ...]   (default: all games)            */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SEEDS = 40;
const sandbox = { console, Math, JSON, Date, Set, Map, Array, Object, Number, String, Error, Infinity, NaN, isFinite, parseFloat, parseInt };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });

load('core/engine.js');
load('games/registry.js');
const MA = sandbox.MindArena;
const only = process.argv.slice(2);
let failures = 0;
const fail = (id, msg) => { failures++; console.error('  ✗ ' + id + ': ' + msg); };

for (const id of MA.manifest) {
  const file = 'games/' + id + '.js';
  if (!fs.existsSync(path.join(ROOT, file))) { fail(id, 'missing ' + file); continue; }
  try { load(file); } catch (e) { fail(id, 'load error: ' + e.message); }
}
const ids = MA.games.map((g) => g.id);
for (const id of MA.manifest) if (!ids.includes(id)) fail(id, 'file did not register a game with id "' + id + '"');

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog/catalog.json'), 'utf8'));
const catIds = new Set(catalog.games.map((g) => g.id));

for (const g of MA.games) {
  if (only.length && !only.includes(g.id)) continue;
  console.log('• ' + g.id);
  if (!/^[a-z0-9-]+$/.test(g.id)) fail(g.id, 'id must be kebab-case');
  if (!Array.isArray(g.skills) || !g.skills.length) fail(g.id, 'skills must be a non-empty array');
  for (const s of g.skills) if (!MA.SKILLS[s]) fail(g.id, 'unknown skill "' + s + '" (see SKILLS in core/engine.js)');
  if (!Array.isArray(g.inspiredBy) || !g.inspiredBy.every((x) => x.show && x.game)) fail(g.id, 'inspiredBy needs [{show, game}]');
  if (!Array.isArray(g.levels) || !g.levels.length) fail(g.id, 'levels must be a non-empty array');
  if (typeof g.validate !== 'function') fail(g.id, 'validate(puzzle) is required');
  if (!catIds.has(g.id)) fail(g.id, 'not listed in catalog/catalog.json');
  for (const level of g.levels) {
    const t0 = Date.now();
    for (let seed = 1; seed <= SEEDS; seed++) {
      let p;
      try { p = g.generate(MA.makeRng(seed * 7919), level); } catch (e) { fail(g.id, level + ' seed ' + seed + ': generate threw ' + e.message); break; }
      const json = JSON.stringify(p);
      if (JSON.stringify(JSON.parse(json)) !== json) { fail(g.id, 'puzzle is not JSON-stable'); break; }
      const again = JSON.stringify(g.generate(MA.makeRng(seed * 7919), level));
      if (again !== json) { fail(g.id, level + ' seed ' + seed + ': generate is not deterministic for a seed'); break; }
      let v;
      try { v = g.validate(p); } catch (e) { v = 'validate threw ' + e.message; }
      if (v !== true) { fail(g.id, level + ' seed ' + seed + ': ' + v); break; }
    }
    const ms = (Date.now() - t0) / SEEDS;
    if (ms > 1500) fail(g.id, level + ': generate too slow (' + ms.toFixed(0) + ' ms avg)');
    console.log('    ' + level.padEnd(7) + ' ok (' + ms.toFixed(1) + ' ms avg)');
  }
}
console.log(failures ? '\n' + failures + ' failure(s)' : '\nAll games passed.');
process.exit(failures ? 1 : 0);
