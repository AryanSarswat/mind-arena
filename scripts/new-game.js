#!/usr/bin/env node
/* Scaffold a new game plugin from templates/game.template.js.
 *
 *   node scripts/new-game.js <id> "<Title>" [--skills deduction,memory] [--show "The Genius"] [--game "Original game name"]
 *
 * Creates games/<id>.js, registers it in games/registry.js, adds (or promotes) its entry in
 * catalog/catalog.json, and regenerates catalog/README.md. The scaffold is a working placeholder game. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const args = process.argv.slice(2);
const flags = {};
const pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i];
  else pos.push(args[i]);
}
const [id, title] = pos;
const die = (m) => { console.error('error: ' + m); process.exit(1); };
if (!id || !title) die('usage: node scripts/new-game.js <id> "<Title>" [--skills a,b] [--show "..."] [--game "..."]');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) die('id must be kebab-case, e.g. "odd-coin-out"');

const VALID_SKILLS = ['mental-math', 'pattern-recognition', 'spatial', 'deduction', 'memory', 'strategy', 'probability'];
const skills = (flags.skills || 'deduction').split(',').map((s) => s.trim()).filter(Boolean);
for (const s of skills) if (!VALID_SKILLS.includes(s)) die('unknown skill "' + s + '". Valid: ' + VALID_SKILLS.join(', '));

const gameFile = path.join(ROOT, 'games', id + '.js');
if (fs.existsSync(gameFile)) die('games/' + id + '.js already exists');

const q = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const show = flags.show || 'TODO show';
const showGame = flags.game || 'TODO original game name (season, match type)';
let src = fs.readFileSync(path.join(ROOT, 'templates/game.template.js'), 'utf8');
src = src
  .replace(/__ID__/g, id)
  .replace(/__TITLE__/g, q(title))
  .replace('__SKILLS__', skills.map((s) => "'" + s + "'").join(', '))
  .replace('__SHOW__', q(show))
  .replace('__SHOW_GAME__', q(showGame));
fs.writeFileSync(gameFile, src);

// registry
const regPath = path.join(ROOT, 'games/registry.js');
const reg = fs.readFileSync(regPath, 'utf8');
if (!reg.includes("'" + id + "'")) {
  const i = reg.lastIndexOf('];');
  if (i < 0) die('could not find the end of the manifest array in games/registry.js');
  fs.writeFileSync(regPath, reg.slice(0, i) + "  '" + id + "',\n" + reg.slice(i));
}

// catalog
const catPath = path.join(ROOT, 'catalog/catalog.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
let entry = cat.games.find((g) => g.id === id);
if (entry) {
  entry.status = 'playable';
  entry.title = title;
} else {
  entry = {
    id, title, status: 'playable', skills,
    sources: [{ show, game: showGame, notes: 'TODO' }],
    mechanic: 'TODO: describe the mechanic in your own words.',
    practice: 'TODO: technique notes.',
  };
  // keep playable games before ideas
  const firstIdea = cat.games.findIndex((g) => g.status !== 'playable');
  cat.games.splice(firstIdea < 0 ? cat.games.length : firstIdea, 0, entry);
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');
require('./build-catalog.js').write();

console.log('\nCreated games/' + id + '.js (working placeholder), registered it, and added it to the catalog.');
console.log('Next: implement the mechanic, fill the TODOs in the plugin and catalog/catalog.json, then run: make check');
