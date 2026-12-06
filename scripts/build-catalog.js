#!/usr/bin/env node
/* Regenerates catalog/README.md from catalog/catalog.json. Run after editing the JSON. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SKILLS = {
  'mental-math': 'Mental math', 'pattern-recognition': 'Pattern recognition', spatial: 'Spatial reasoning',
  deduction: 'Deduction & inference', memory: 'Working memory', strategy: 'Strategy & game theory', probability: 'Probability',
};
function render() {
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog/catalog.json'), 'utf8'));
const src = (g) => g.sources.map((s) => s.show + (s.season ? ' ' + s.season : '') + ': ' + s.game).join('; ');
let md = '# Game catalog\n\n_Generated from `catalog.json` by `node scripts/build-catalog.js`. Do not edit by hand._\n\n';
md += cat.about + '\n\n';
const playable = cat.games.filter((g) => g.status === 'playable');
const ideas = cat.games.filter((g) => g.status !== 'playable');
md += '## By skill\n\n';
for (const [k, label] of Object.entries(SKILLS)) {
  const gs = playable.filter((g) => g.skills.includes(k));
  if (!gs.length) continue;
  md += '- **' + label + '**: ' + gs.map((g) => '[' + g.title + '](#' + g.id + ')').join(', ') + '\n';
}
md += '\n## Playable games (' + playable.length + ')\n\n';
for (const g of playable) {
  md += '### ' + g.title + '\n<a id="' + g.id + '"></a>\n\n';
  md += '- **Skills:** ' + g.skills.map((s) => SKILLS[s] || s).join(', ') + '\n';
  md += '- **Inspired by:** ' + src(g) + '\n';
  md += '- **Mechanic:** ' + g.mechanic + '\n';
  md += '- **How to get better:** ' + g.practice + '\n';
  md += '- **Play:** `index.html#/' + g.id + '` · code: [`games/' + g.id + '.js`](../games/' + g.id + '.js)\n\n';
}
md += '## Backlog (researched, not built yet)\n\n| Idea | Skills | Source | Mechanic |\n|---|---|---|---|\n';
for (const g of ideas) md += '| ' + g.title.replace('(idea) ', '') + ' | ' + g.skills.join(', ') + ' | ' + src(g) + ' | ' + g.mechanic + ' |\n';
return { md, playable: playable.length, ideas: ideas.length };
}

function write() {
  const r = render();
  fs.writeFileSync(path.join(ROOT, 'catalog/README.md'), r.md);
  console.log('Wrote catalog/README.md (' + r.playable + ' playable, ' + r.ideas + ' ideas)');
}

module.exports = { render, write };
if (require.main === module) write();
