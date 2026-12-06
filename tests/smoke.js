#!/usr/bin/env node
/* Browser smoke test: opens index.html from disk in headless Chromium, renders every game at every level,
 * presses "New puzzle", and fails on any page error or empty board.
 * Needs Playwright:  npm i --no-save playwright && npx playwright install chromium
 * (or a global install). Set CHROME_PATH to use an existing Chrome instead of Playwright's. */
'use strict';
const path = require('path');
const { execSync } = require('child_process');

function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* fall through */ }
  try { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } catch (e) { /* fall through */ }
  console.error('Playwright not found. Install with: npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

(async () => {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const base = 'file://' + path.join(__dirname, '..', 'index.html');

  await page.goto(base);
  await page.waitForFunction(() => window.MindArena && MindArena.games.length === MindArena.manifest.length, null, { timeout: 10000 });
  const games = await page.evaluate(() => MindArena.games.map((g) => ({ id: g.id, levels: g.levels })));
  let failures = 0;
  for (const g of games) {
    for (const level of g.levels) {
      const before = errors.length;
      await page.goto(base + '#/' + g.id + '?level=' + level + '&seed=12345');
      await page.waitForTimeout(150);
      const filled = await page.evaluate(() => { const s = document.querySelector('.stage'); return !!s && s.children.length > 0; });
      await page.click('button:has-text("New puzzle")');
      await page.waitForTimeout(150);
      const ok = filled && errors.length === before;
      if (!ok) failures++;
      console.log((ok ? '  ✓ ' : '  ✗ ') + g.id + ' [' + level + ']' + (ok ? '' : ' ' + (filled ? errors.slice(before).join(' | ') : 'empty board')));
    }
  }
  await browser.close();
  console.log(failures ? failures + ' smoke failure(s)' : 'Smoke test passed (' + games.length + ' games).');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
