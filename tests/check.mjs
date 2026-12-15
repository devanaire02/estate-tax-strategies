// Browser check. node tests/check.mjs [--shots DIR] [--url https://...]
// Serves this folder itself (unless --url), steps through every walk-through at each window size, and reports
// page errors, unexpected requests, text that overflows the picture, and sideways scrolling.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const shots = arg('--shots'); let url = arg('--url'), server;
if (shots) await mkdir(shots, { recursive: true });
if (!url) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  server = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; try { const b = await readFile(join(root, p === '/' ? 'index.html' : decodeURIComponent(p))); r.writeHead(200, { 'content-type': types[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); url = `http://127.0.0.1:${server.address().port}/`;
}
const home = new URL(url).origin;
const ALLOWED = [home, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://devanaire02.github.io', 'https://raw.githubusercontent.com'];
const { STRATEGIES } = await import('../js/strategies.js');
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
let bad = 0; const fail = m => { bad++; console.log('  FAIL ' + m); };

async function open(w, h, opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: opts.motion ? 'no-preference' : 'reduce' });
  page.on('pageerror', e => fail(`${w}x${h} ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !opts.blocked) fail(`${w}x${h} console: ${m.text()}`); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith('data:') && !ALLOWED.some(a => u.startsWith(a))) fail('unexpected request ' + u); });
  if (opts.blocked) await page.route(u => !u.href.startsWith(home) || u.pathname.endsWith('.json'), r => r.abort());
  return page;
}
// Anything that sticks out: page wider than the window, or words in the picture cut off or on top of each other.
const inspect = page => page.evaluate(() => {
  const out = [], de = document.documentElement;
  if (de.scrollWidth > innerWidth + 1) out.push(`page is ${de.scrollWidth - innerWidth}px too wide`);
  const svg = document.querySelector('#stage');
  if (svg && svg.getClientRects().length) {
    const s = svg.getBoundingClientRect(), t = [...svg.querySelectorAll('text')].filter(n => n.textContent && n.getBBox().width).map(n => ({ t: n.textContent, r: n.getBoundingClientRect(), g: n.closest('.seg-label,.flow'), tick: !!n.closest('.ticks'), above: !!n.closest('.l-above,.flow') }));
    for (const a of t) if (a.r.left < s.left - 1 || a.r.right > s.right + 1 || a.r.top < s.top - 1 || a.r.bottom > s.bottom + 1) out.push(`cut off: "${a.t}"`);
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i], b = t[j]; if (a.g && a.g === b.g) continue;
      if ((a.tick && !b.above) || (b.tick && !a.above)) continue;          // a gauge mark behind a fill can't be seen
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 2 && y > 10) out.push(`overlap: "${a.t}" / "${b.t}"`);
    }
  }
  for (const n of document.querySelectorAll('.rail button span,.m-big b,.bar-tax b,.fig-btn')) if (n.getClientRects().length && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') out.push(`tight: "${n.textContent}"`);
  if (/NaN|undefined|Infinity/.test(document.querySelector('main').innerText)) out.push('NaN or undefined in text');
  return [...new Set(out)];
});

// 100% and 150% zoom of each screen (zoom shrinks the CSS window), less about 130px of browser chrome.
const SIZES = [[1720, 1310, 'half'], [1920, 950, 'hd'], [1366, 640, 'laptop'], [1147, 873, 'half-150'], [1280, 633, 'hd-150'], [911, 427, 'laptop-150']];
for (const [w, h, name] of SIZES) {
  console.log(name, w, h);
  const page = await open(w, h); await page.goto(url, { waitUntil: 'networkidle' });
  for (const tab of ['your-estate', 'more', 'side-by-side', 'states']) {
    await page.goto(url + '#' + tab); await page.waitForTimeout(60);
    for (const m of await inspect(page)) fail(`${name} ${tab}: ${m}`);
    if (await page.evaluate(() => scrollY) > 0) fail(`${name} ${tab}: opens scrolled down`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-${tab}.png`), fullPage: true });
  }
  for (const s of STRATEGIES) {
    await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(60);
    const n = await page.locator('#rail button').count();
    for (let i = 0; i < n; i++) {
      for (const m of await inspect(page)) fail(`${name} ${s.id} step ${i + 1}: ${m}`);
      if (shots && (name === 'half' || (s.id === 'flp' || s.id === 'credit-shelter') && i === 3)) await page.screenshot({ path: join(shots, `${name}-${s.id}-${i + 1}.png`) });
      await page.keyboard.press('PageDown'); await page.waitForTimeout(15);
    }
  }
  // Present mode: the buttons have to be on screen without scrolling.
  await page.goto(`${url}#walk-throughs/flp`); await page.waitForTimeout(60); await page.keyboard.press('p'); await page.waitForTimeout(60);
  for (const s of [1, 2, 3, 4, 5, 6]) {
    const over = await page.evaluate(() => { const b = document.querySelector('.nav').getBoundingClientRect(); return b.bottom - innerHeight; });
    if (over > 1 && name !== 'laptop-150') fail(`${name} present step ${s}: buttons are ${Math.round(over)}px below the window`);
    for (const m of await inspect(page)) fail(`${name} present ${s}: ${m}`);
    if (shots && s === 4) await page.screenshot({ path: join(shots, `${name}-present.png`) });
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(15);
  }
  await page.keyboard.press('Escape'); await page.keyboard.press('f'); await page.waitForTimeout(80);
  if (await page.locator('#board figure').count() !== 6) fail(`${name}: full view should show 6 steps`);
  if (shots) await page.screenshot({ path: join(shots, `${name}-full.png`), fullPage: true });
  await page.close();
}

console.log('settings: no state tax, single, extremes of every slider');
{
  const page = await open(1720, 1310); await page.goto(url, { waitUntil: 'networkidle' });
  for (const s of STRATEGIES) {
    await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(40);
    for (const end of ['min', 'max']) {
      const count = await page.locator('#inputs input').count();
      for (let i = 0; i < count; i++) await page.locator('#inputs input').nth(i).evaluate((n, e) => { n.value = n[e]; n.dispatchEvent(new Event('input', { bubbles: true })); }, end);
      const n = await page.locator('#rail button').count();
      for (let i = 0; i < n; i++) { await page.locator('#rail button').nth(i).click(); for (const m of await inspect(page)) fail(`${s.id} all ${end} step ${i + 1}: ${m}`); }
    }
  }
  await page.locator('[data-state=none]').click(); if (!/taxed at 40%/.test(await page.locator('#l-note').innerText())) fail('no-state setting did not reach the ledger');
  await page.close();
}
console.log('motion: a step finishes before the next starts');
{
  const page = await open(1720, 1310, { motion: true }); await page.goto(`${url}#walk-throughs/flp`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 4; i++) await page.keyboard.press('PageDown');
  await page.waitForTimeout(1400);
  if (await page.locator('#rail [aria-current] b').innerText() !== '2') fail('four quick presses should move one step');
  await page.keyboard.press('PageDown'); await page.waitForTimeout(1400); await page.keyboard.press('PageUp'); await page.waitForTimeout(1400);
  if (await page.locator('#rail [aria-current] b').innerText() !== '2') fail('PageUp should go back');
  if (shots) { await page.keyboard.press('PageDown'); await page.waitForTimeout(420); await page.screenshot({ path: join(shots, 'motion-mid.png') }); }
  await page.close();
}
console.log('everything outside the site blocked');
{
  const page = await open(1720, 1310, { blocked: true }); await page.goto(url); await page.waitForTimeout(700);
  if (!/million/.test(await page.locator('#bars').innerText())) fail('blocked: bill is missing');
  await page.goto(`${url}#walk-throughs/grat`); await page.waitForTimeout(100);
  if (!/6%/.test(await page.locator('#l-note').innerText())) fail('blocked: built-in IRS rate missing');
  await page.close();
}
console.log('print');
{
  const page = await open(1100, 900); await page.goto(`${url}#walk-throughs/flp`, { waitUntil: 'networkidle' });
  if (shots) await page.pdf({ path: join(shots, 'print-flp.pdf'), format: 'Letter', landscape: true, printBackground: true });
  await page.close();
}
await browser.close(); if (server) server.close();
console.log(bad ? `${bad} problem(s)` : 'All passed'); process.exit(bad ? 1 : 0);
