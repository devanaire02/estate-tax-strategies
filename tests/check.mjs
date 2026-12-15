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
const { STRATEGIES, MORE } = await import('../js/strategies.js');
const { TERMS, SHEETS, RULINGS } = await import('../js/explain.js');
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

// The same for a panel over the page: inside the window, its buttons in view, nothing cut off sideways, labels that fit their bars.
const panel = (page, sel) => page.evaluate(sel => {
  const out = [], el = document.querySelector(sel), r = el.getBoundingClientRect();
  if (!r.width) return ['not showing'];
  if (r.top < -1 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`runs off the window (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
  for (const n of el.querySelectorAll('*')) {
    const b = n.getBoundingClientRect(); if (!b.width || n.matches('.vh,.vh *')) continue;
    if (b.right > r.right + 1 || b.left < r.left - 1) out.push(`sticks out: ${n.tagName} "${n.textContent.slice(0, 40)}"`);
    if (n.matches('.xb-track i') && n.scrollWidth > n.clientWidth + 1 && n.firstElementChild && !n.firstElementChild.matches('.vh')) out.push(`bar label cut: "${n.textContent}"`);
    if (n.matches('.xb-top') && n.scrollWidth > n.clientWidth + 1) out.push(`bar heading too wide: "${n.textContent}"`);
  }
  const body = el.querySelector('.fb-body,.sh-body'); if (body.clientHeight < innerHeight * .3) out.push(`only ${body.clientHeight}px to read in`);
  if (body.scrollWidth > body.clientWidth + 1) out.push('scrolls sideways');
  if (/NaN|undefined|Infinity|null/.test(el.innerText)) out.push('NaN or undefined in text');
  return [...new Set(out)];
}, sel);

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
  // The drawer opens over Present, and the arrows wait until it's closed.
  if (await page.locator('#say-p .term').count()) {
    const at = await page.locator('#rail [aria-current] b').innerText(); await page.locator('#say-p .term').first().click(); await page.keyboard.press('ArrowLeft');
    if (!await page.locator('#sheet.in').count()) fail(`${name}: the drawer didn’t open over Present`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(30);
    if (await page.locator('#sheet[open]').count()) fail(`${name}: Esc should close the drawer`);
    if (await page.locator('#rail [aria-current] b').innerText() !== at) fail(`${name}: arrows moved the steps behind the drawer`);
    if (!await page.locator('body.present').count()) fail(`${name}: closing the drawer also left Present`);
  }
  await page.keyboard.press('Escape'); await page.keyboard.press('f'); await page.waitForTimeout(80);
  if (await page.locator('#board figure').count() !== 6) fail(`${name}: full view should show 6 steps`);
  if (shots) await page.screenshot({ path: join(shots, `${name}-full.png`), fullPage: true });
  // Every card turned over, every term, ruling and "how it's figured" in the drawer.
  await page.goto(url + '#more'); await page.waitForTimeout(60);
  for (const m of MORE) {
    await page.locator(`[data-brief=${m.id}]`).click(); await page.waitForTimeout(40);
    if (!page.url().endsWith('#more/' + m.id)) fail(`${name} card ${m.id}: address didn’t change`);
    for (const x of await panel(page, '#flip-back')) fail(`${name} card ${m.id}: ${x}`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-card-${m.id}.png`) });
    await page.keyboard.press('Escape'); await page.waitForTimeout(20); if (await page.locator('#flip[open]').count()) fail(`${name} card ${m.id}: Esc didn’t close it`);
  }
  for (const [kind, ids] of [['term', Object.keys(TERMS)], ['sheet', Object.keys(SHEETS)], ['ruling', RULINGS.map((_, i) => i)]]) for (const id of ids) {
    await page.evaluate(([k, i]) => import('./js/panels.js').then(p => p.openSheet(k, i)), [kind, id]); await page.waitForTimeout(20);
    for (const x of await panel(page, '#sheet')) fail(`${name} ${kind} ${id}: ${x}`);
    if (shots && (name === 'half' || name === 'laptop-150')) await page.screenshot({ path: join(shots, `${name}-${kind}-${id}.png`) });
    await page.keyboard.press('Escape'); await page.waitForTimeout(10);
  }
  await page.close();
}

console.log('cards: keys, links and typed amounts');
{
  const page = await open(1720, 1310); await page.goto(url + '#more/upstream', { waitUntil: 'networkidle' });
  const title = () => page.locator('#fb-h').innerText();
  if (await title() !== 'Upstream planning') fail('a link to a card should open it');
  await page.keyboard.press('ArrowRight'); if (await title() !== 'Moving to another state') fail('→ should turn to the next card');
  await page.keyboard.press('ArrowRight'); if (await title() !== 'Moving to another state') fail('→ on the last card should stay put');
  await page.keyboard.press('ArrowLeft'); if (await title() !== 'Upstream planning') fail('← should turn back');
  await page.locator('#flip-back .term').first().click(); await page.waitForTimeout(30); if (!await page.locator('#sheet[open]').count()) fail('a term on a card should open the drawer');
  await page.keyboard.press('Escape'); await page.waitForTimeout(30); if (!await page.locator('#flip[open]').count()) fail('Esc should close the drawer and leave the card');
  await page.locator('#flip-back .see a').first().click(); await page.waitForTimeout(60); if (await page.locator('dialog[open]').count() || !page.url().includes('#walk-throughs/')) fail('a related link should close the card and go there');
  await page.goto(url + '#your-estate'); await page.waitForTimeout(60);
  const est = page.locator('#est-in'), bill = () => page.locator('#bars').innerText();
  for (const [typed, shown] of [['62.5', '$62.5 million'], ['$12,350,000', '$12.35 million'], ['8m', '$8 million'], ['500000', '$1 million'], ['3 billion', '$1 billion'], ['abc', '$1 billion']]) {
    await est.click(); await page.keyboard.type(typed); await page.keyboard.press('Enter'); const v = await est.inputValue();
    if (v !== shown) fail(`typed "${typed}", shows "${v}" instead of "${shown}"`);
    for (const m of await inspect(page)) fail(`estate ${typed}: ${m}`);
  }
  const before = await bill(); await page.locator('#est-pick').selectOption('25000000');
  if (await est.inputValue() !== '$25 million' || await bill() === before) fail('picking $25 million should change the bill');
  await page.locator('[data-sheet=figured]').click(); await page.waitForTimeout(30); if (!/\$25 million/.test(await page.locator('#sheet').innerText())) fail('the explanation should use the estate on the page');
  await page.keyboard.press('Escape');
  await page.goto(url + '#walk-throughs/flp'); await page.waitForTimeout(60);
  const val = page.locator('#inputs .val').first(), range = page.locator('#inputs input[type=range]').first(), top = await range.getAttribute('max');
  await val.click(); await page.keyboard.type('12.5'); await page.keyboard.press('Enter'); if (await range.inputValue() !== '12500000' && await val.inputValue() !== '$12.5M') fail('typing 12.5 should set $12.5 million, got ' + await val.inputValue());
  await val.click(); await page.keyboard.type('900'); await page.keyboard.press('Enter'); if (await range.inputValue() !== top) fail('a number past the end should stop at the end');
  if (!/^From /.test(await page.locator('#inputs .hint').first().innerText())) fail('out of range should say the range');
  await page.close();
}

console.log('settings: no state tax, single, extremes of every slider');
{
  const page = await open(1720, 1310); await page.goto(url, { waitUntil: 'networkidle' });
  for (const s of STRATEGIES) {
    await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(40);
    for (const end of ['min', 'max']) {
      const count = await page.locator('#inputs input[type=range]').count();
      for (let i = 0; i < count; i++) await page.locator('#inputs input[type=range]').nth(i).evaluate((n, e) => { n.value = n[e]; n.dispatchEvent(new Event('input', { bubbles: true })); }, end);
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
console.log('motion: a card turns over and back');
{
  const page = await open(1720, 1310, { motion: true }); await page.goto(url + '#more', { waitUntil: 'networkidle' });
  const grab = async (k, ms) => { await page.waitForTimeout(ms); if (shots) await page.screenshot({ path: join(shots, `flip-${k}.png`) }); };
  await page.locator('[data-brief=self-canceling-note]').click(); await grab('1', 160); await grab('2', 180); await grab('3', 700);
  if (!await page.locator('.fb-body').isVisible()) fail('the card should be showing its back');
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); if (await page.locator('#fb-h').innerText() !== 'Private annuity') fail('→ should turn the card');
  await page.keyboard.press('Escape'); await grab('4', 300); await page.waitForTimeout(900);
  if (await page.locator('dialog[open],.card.turned').count()) fail('the card should be back in the grid');
  if (await page.evaluate(() => document.activeElement.dataset.brief) !== 'private-annuity') fail('the keyboard should land on the card that closed');
  await page.locator('[data-brief=upstream]').click(); await page.evaluate(() => { location.hash = '#states'; }); await page.waitForTimeout(1200);
  if (await page.locator('dialog[open],.card.turned').count()) fail('leaving midway should tidy up');
  await page.goto(url + '#more'); await page.waitForTimeout(80); await page.locator('[data-brief=upstream]').click(); await page.waitForTimeout(1100); if (!await page.locator('.fb-body').isVisible()) fail('a card should still open after leaving midway');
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
  await page.goto(`${url}#more/self-canceling-note`); await page.waitForTimeout(100); if (shots) await page.pdf({ path: join(shots, 'print-card.pdf'), format: 'Letter', printBackground: true });
  await page.close();
}
await browser.close(); if (server) server.close();
console.log(bad ? `${bad} problem(s)` : 'All passed'); process.exit(bad ? 1 : 0);
