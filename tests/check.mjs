// Browser check. node tests/check.mjs [--shots DIR] [--url https://... or file:///...html]
// --size half (or hd, laptop, half-150, hd-150, laptop-150) runs one window size; --size rest runs everything but the sizes.
// Serves this folder itself (unless --url), steps through every walk-through at each window size, and reports page errors,
// unexpected requests, words on top of each other or cut off, words past the dark band, and anything that has to scroll in Present.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const shots = arg('--shots'), only = arg('--size'); let url = arg('--url'), server, broken = null, cut = 0;
if (shots) await mkdir(shots, { recursive: true });
if (!url) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  server = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; if (broken && p.endsWith(broken) && cut > 0) { cut--; r.writeHead(503); r.end(); return; } try { const b = await readFile(join(root, p === '/' ? 'index.html' : decodeURIComponent(p))); r.writeHead(200, { 'content-type': types[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); url = `http://127.0.0.1:${server.address().port}/`;
}
const file = url.startsWith('file:'), home = file ? 'file://' : new URL(url).origin;
const ALLOWED = [home, 'https://devanaire02.github.io', 'https://raw.githubusercontent.com'];
const { STRATEGIES, MORE } = await import('../js/strategies.js');
const { TERMS, SHEETS, RULINGS } = await import('../js/explain.js');
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
let bad = 0; const told = new Set(), fail = m => { bad++; if (!told.has(m)) { told.add(m); console.log('  FAIL ' + m); } };

async function open(w, h, opts = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: opts.motion ? 'no-preference' : 'reduce' });
  page.on('pageerror', e => fail(`${w}x${h} ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !opts.blocked) fail(`${w}x${h} console: ${m.text()}`); });
  page.on('request', r => { const u = r.url(); if (!/^(data|blob):/.test(u) && !ALLOWED.some(a => u.startsWith(a))) fail('unexpected request ' + u); });
  if (opts.blocked) await page.route(u => !u.href.startsWith(home) || u.pathname.endsWith('.json'), r => r.abort());
  return page;
}
const ready = page => page.waitForSelector('.page.on', { timeout: 8000 });
// Anything that sticks out or sits on top of something else on the screen that's showing.
const inspect = page => page.evaluate(() => {
  const out = [], p = document.querySelector('.page.on'), P = p.getBoundingClientRect();
  if (p.scrollWidth > p.clientWidth + 1) out.push(`page is ${p.scrollWidth - p.clientWidth}px too wide`);
  /* the words in a picture: inside it, and clear of each other */
  for (const box of ['#stage', '#bars'].map(x => document.querySelector(x)).filter(x => x.closest('.page.on') && x.getClientRects().length)) {
    const s = box.getBoundingClientRect(), t = [...box.querySelectorAll('svg text')].map(n => ({ t: n.textContent, r: n.getBoundingClientRect() }));
    if (!t.length) out.push(`${box.id}: no words in the picture`);
    for (const a of t) if (a.r.left < s.left - 1 || a.r.right > s.right + 1 || a.r.top < s.top - 2 || a.r.bottom > s.bottom + 4) out.push(`cut off: "${a.t}"`);
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i].r, b = t[j].r, x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 2 && y > .32 * Math.min(a.height, b.height)) out.push(`overlap: "${t[i].t}" / "${t[j].t}"`); }
  }
  /* the band: every word above its bottom edge, inside the window, and no column over the next */
  const band = document.querySelector('#band'); if (band.getClientRects().length) {
    const B = band.getBoundingClientRect(), cols = [...band.querySelectorAll(':scope>:not([hidden])>*')].filter(n => n.getClientRects().length).map(n => { const r = document.createRange(); r.selectNodeContents(n); return [n.id || n.className, r.getBoundingClientRect()]; });
    for (const [n, r] of cols) { if (r.bottom > B.bottom - 3) out.push(`band: ${n} runs ${Math.round(r.bottom - B.bottom + 3)}px past the bottom`); if (r.right > innerWidth - 12) out.push(`band: ${n} is too wide`); }
    cols.forEach(([n, r], i) => { const q = cols[i + 1]; if (q && q[1].top < r.bottom && r.right > q[1].left + 1) out.push(`band: ${n} runs into ${q[0]}`); });
  }
  for (const n of document.querySelectorAll('.page.on :is(.steps button,.cmp b,.tile em,.list a,.group a,.th b),.band :is(.big,.m-bar b,.m-bar span,.sc-big b)')) { if (!n.getClientRects().length) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(), box = (n.closest('.steps button,.compare,.tile,.list a,.group,.th,.m-bar,.sc-big,.m-big,#e-panel>div') || p).getBoundingClientRect(); if (b.width && b.right > box.right + 1) out.push(`sticks out: "${n.textContent}"`); }
  for (const n of document.querySelectorAll('#rail button,.bar .ctl button,.tools button')) if (n.getClientRects().length) { if (n.scrollWidth > n.clientWidth + 1) out.push(`tight: "${n.textContent}"`); const r = n.getBoundingClientRect(); if (r.right > innerWidth || r.bottom > innerHeight) out.push(`off the window: "${n.textContent}"`); }
  if (/NaN|undefined|Infinity/.test(document.querySelector('main').innerText + band.innerText + document.querySelector('#stage').textContent + document.querySelector('#bars').textContent)) out.push('NaN or undefined in text');
  return [...new Set(out)];
});
// In Present everything has to fit the window without scrolling.
const fits = page => page.evaluate(() => { const out = [], p = document.querySelector('.page.on'); if (p.scrollHeight > p.clientHeight + 2) out.push(`the page is ${p.scrollHeight - p.clientHeight}px too tall`);
  const pic = document.querySelector('#stage').getBoundingClientRect(); if (pic.height < innerHeight * .3) out.push(`the picture is only ${Math.round(pic.height)}px tall`); return out; });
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
const at = page => page.locator('#steps [aria-current]').evaluate(n => [...n.parentElement.children].indexOf(n) + 1);

// His two work windows, the laptop, and each of them zoomed to 150%.
const SIZES = [[1918, 1430, 'half'], [1920, 1030, 'hd'], [1366, 768, 'laptop'], [1279, 953, 'half-150'], [1280, 687, 'hd-150'], [911, 512, 'laptop-150']].filter(s => !only || only.split(',').includes(s[2]));
for (const [w, h, name] of SIZES) {
  console.log(name, w, h);
  const page = await open(w, h); await page.goto(url); await ready(page);
  if (await page.locator('.p-open.on').count() !== 1) fail(`${name}: should open on the opening`);
  /* the opening's words stay above the floor and left of the slabs */
  const peek = await page.evaluate(() => { const p = document.querySelector('#page-opening'), s = p.querySelector('.scene'), S = s.getBoundingClientRect(), r = parseFloat(getComputedStyle(s).fontSize), floor = S.bottom - (S.height < 30 * r ? 4.4 : 5.9) * r, w = Math.min(S.width * (S.width / S.height < 1.9 ? .15 : .145), S.height * .34), left = S.width * .65 - 1.44 * w, top = floor - (floor - S.top - 2 * r) * .58 - w * .1;
    const box = [...p.querySelectorAll('h1,.sub,.acts')].map(n => { const w = document.createTreeWalker(n, 4), o = []; while (w.nextNode()) { const g = document.createRange(); g.selectNodeContents(w.currentNode); o.push(...(w.currentNode.parentElement.matches('a') ? w.currentNode.parentElement : g).getClientRects()); } return o; }).flat(); return [p.scrollHeight - p.clientHeight, Math.max(...box.map(b => b.bottom)) - floor, Math.max(0, ...box.filter(b => b.bottom - b.height * .25 > top).map(b => b.right - left))]; });
  if (peek[0] > 1) fail(`${name} opening: scrolls ${peek[0]}px`); if (peek[1] > -4) fail(`${name} opening: words run into the floor by ${Math.round(peek[1] + 4)}px`); if (peek[2] > 0) fail(`${name} opening: words run into the slabs by ${Math.round(peek[2])}px`);
  if (shots) await page.screenshot({ path: join(shots, `${name}-opening.png`) });
  for (const tab of ['your-estate', 'more', 'side-by-side', 'states']) {
    await page.goto(url + '#' + tab); await page.waitForTimeout(120);
    for (const m of await inspect(page)) fail(`${name} ${tab}: ${m}`);
    if (await page.evaluate(() => document.querySelector('.page.on').scrollTop) > 0) fail(`${name} ${tab}: opens scrolled down`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-${tab}.png`) });
    /* part way down and at the bottom, the picture that stays put doesn't cover the words below it */
    if (tab === 'your-estate') for (const part of [.5, 1]) {
      const hit = await page.evaluate(part => { const p = document.querySelector('.page.on'); p.scrollTop = part * (p.scrollHeight - p.clientHeight); const box = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); }, a = box(p.querySelector('.now')), f = box(p.querySelector('.foot')); return Math.min(a.right, f.right) > Math.max(a.left, f.left) ? a.bottom - f.top : 0; }, part);
      if (hit > 0) fail(`${name} ${tab}: scrolled ${part * 100}%, the picture's words run ${Math.round(hit)}px into the small print`);
    }
  }
  for (const mode of ['page', 'present']) for (const s of STRATEGIES) {
    await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(60);
    if (mode === 'present' && !await page.locator('body.presenting').count()) { await page.keyboard.press('p'); await page.waitForTimeout(60); }
    const n = await page.locator('#rail button').count();
    for (let i = 0; i < n; i++) {
      for (const m of await inspect(page)) fail(`${name} ${mode} ${s.id} ${i + 1}: ${m}`);
      if (mode === 'present') for (const m of await fits(page)) fail(`${name} present ${s.id} ${i + 1}: ${m}`);
      if (shots && mode === 'present' && i === n - 2) await page.screenshot({ path: join(shots, `${name}-present-${s.id}.png`) });
      await page.keyboard.press('PageDown'); await page.waitForTimeout(20);
    }
  }
  // Still in Present, on the last strategy: the drawer opens over it, and the arrows wait until it's closed.
  await page.goto(`${url}#walk-throughs/flp/5`); await page.waitForTimeout(80);
  if (await page.locator('#say-p .term').count()) {
    const was = await at(page); await page.locator('#say-p .term').first().click(); await page.keyboard.press('ArrowLeft');
    if (!await page.locator('#sheet.in').count()) fail(`${name}: the drawer didn’t open over Present`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(40);
    if (await page.locator('#sheet[open]').count()) fail(`${name}: Esc should close the drawer`);
    if (await at(page) !== was) fail(`${name}: arrows moved the steps behind the drawer`);
    if (!await page.locator('body.presenting').count()) fail(`${name}: closing the drawer also left Present`);
  }
  await page.keyboard.press('Escape'); await page.waitForTimeout(60); if (await page.locator('body.presenting').count()) fail(`${name}: Esc should close Present`);
  for (const s of STRATEGIES) { await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(60); await page.keyboard.press('f'); await page.waitForTimeout(80);
    const k = await page.evaluate(() => { const t = [...document.querySelectorAll('#board svg')].flatMap(v => { const V = v.getBoundingClientRect(), a = [...v.querySelectorAll('text')].map(n => ({ t: n.textContent, r: n.getBoundingClientRect() })), o = []; a.forEach((x, i) => { if (x.r.right > V.right + 2 || x.r.left < V.left - 2 || x.r.bottom > V.bottom + 2) o.push('cut off: ' + x.t); a.slice(i + 1).forEach(y => { if (Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left) > 2 && Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top) > .45 * Math.min(x.r.height, y.r.height)) o.push(`overlap: ${x.t} / ${y.t}`); }); }); return o; }); return { t, li: document.querySelectorAll('#board figure').length, steps: document.querySelectorAll('#rail button').length }; });
    if (k.li !== k.steps) fail(`${name} full ${s.id}: shows ${k.li} of ${k.steps} steps`); k.t.forEach(m => fail(`${name} full ${s.id}: ${m}`)); for (const m of await inspect(page)) fail(`${name} full ${s.id}: ${m}`); }
  // Every card turned over, every term, ruling and "how it's figured" in the drawer.
  await page.goto(url + '#more'); await page.waitForTimeout(80);
  for (const m of MORE) {
    await page.locator(`[data-brief=${m.id}]`).click(); await page.waitForTimeout(40);
    if (!page.url().endsWith('#more/' + m.id)) fail(`${name} card ${m.id}: address didn’t change`);
    for (const x of await panel(page, '#flip-back')) fail(`${name} card ${m.id}: ${x}`);
    if (shots && ['half', 'laptop-150'].includes(name)) await page.screenshot({ path: join(shots, `${name}-card-${m.id}.png`) });
    await page.keyboard.press('Escape'); await page.waitForTimeout(20); if (await page.locator('#flip[open]').count()) fail(`${name} card ${m.id}: Esc didn’t close it`);
  }
  if (!file) for (const [kind, ids] of [['term', Object.keys(TERMS)], ['sheet', Object.keys(SHEETS)], ['ruling', RULINGS.map((_, i) => i)]]) for (const id of ids) {
    await page.evaluate(([k, i]) => import('./js/panels.js').then(p => p.openSheet(k, i)), [kind, id]); await page.waitForFunction(() => document.querySelector('#sheet').getBoundingClientRect().right <= innerWidth + 1, null, { timeout: 3000 }).catch(() => {});
    for (const x of await panel(page, '#sheet')) fail(`${name} ${kind} ${id}: ${x}`);
    if (shots && name === 'half') await page.screenshot({ path: join(shots, `${name}-${kind}-${id}.png`) });
    await page.keyboard.press('Escape'); await page.waitForTimeout(10);
  }
  await page.close();
}

if (!only || only === 'rest') {
console.log('links, the strategy list and real mouse clicks');
{
  const page = await open(1918, 1430); await page.goto(url); await ready(page);
  const click = async sel => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(90); };
  await click('.acts .pickd'); if (!page.url().endsWith('#your-estate')) fail('the opening button should go to Your estate');
  for (const t of ['walk-throughs', 'more', 'side-by-side', 'states', 'your-estate']) { await click(`.tabs a[href="#${t}"]`); if (!await page.locator(`#page-${t}.on`).count()) fail(`the ${t} tab doesn’t open`); }
  await page.goto(url + '#walk-throughs/flp/4'); await page.waitForTimeout(90); if (await at(page) !== 4 || !/Family limited/.test(await page.locator('#w-kick').textContent())) fail('#walk-throughs/flp/4 should open step 4');
  await click('#w-panel [data-act=next]'); if (await at(page) !== 5 || !page.url().endsWith('/flp/5')) fail('Next should move a step and the address');
  await click('#w-panel [data-act=back]'); if (await at(page) !== 4) fail('Back should go back'); await click('#steps button:nth-child(2)'); if (await at(page) !== 2) fail('picking a step should go there');
  await page.keyboard.press('Space'); if (await at(page) !== 3) fail('Space should move a step'); await page.keyboard.press('ArrowRight'); if (await at(page) !== 4) fail('→ should move a step'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('PageUp'); if (await at(page) !== 2) fail('← and PageUp should go back');
  await click('#list a[data-id=slat]'); if (!/SLAT/.test(await page.locator('#w-kick').textContent()) || await page.locator('#list [aria-current]').getAttribute('data-id') !== 'slat') fail('picking SLAT in the list should open it');
  await click('#present'); if (!await page.locator('body.presenting').count()) fail('Present should open'); await click('.bar [data-act=next]'); if (await at(page) !== 2) fail('Next in Present'); await click('#rail li:nth-child(4) button'); if (await at(page) !== 4) fail('the steps along the bottom should work'); await click('#pick'); if (!await page.locator('#menu').isVisible()) fail('the list of strategies should open in Present'); await page.keyboard.press('Escape'); if (await page.locator('#menu').isVisible() || !await page.locator('body.presenting').count()) fail('Esc should close the list and stay in Present'); await click('#pick'); await click('#menu a[data-id=flp]'); if (!/Family limited/.test(await page.locator('#w-kick').textContent()) || !await page.locator('body.presenting').count()) fail('picking a strategy in Present should stay in Present'); await click('#rail li:nth-child(4) button');
  await click('.tools [data-act=full]'); if (!await page.locator('#board svg').count()) fail('Full view in Present'); await page.keyboard.press('Escape'); if (await at(page) !== 4 || !await page.locator('body.presenting').count()) fail('Esc should go back to one step at a time, still in Present'); await click('.tools .show-only[data-act=present]'); if (await page.locator('body.presenting').count()) fail('Close should close Present');
  for (const s of STRATEGIES) { const n = s.id; await page.goto(`${url}#walk-throughs/${n}/3`); await page.waitForTimeout(50); if (await at(page) !== 3 || !page.url().endsWith(`${n}/3`)) fail(`link ${n}/3`); }
  await page.goto(url + '#nowhere'); await page.waitForTimeout(60); if (!await page.locator('#page-your-estate.on').count()) fail('an unknown link should open Your estate');
  await page.goto(url + '#states'); await page.waitForTimeout(90); for (const k of ['NY', 'MD', 'PA']) { await click(`[data-tile=${k}]`); for (const m of await inspect(page)) fail(`state ${k}: ${m}`); if (!await page.locator(`[data-tile=${k}][aria-pressed=true]`).count()) fail(`picking ${k}`); }
  await page.goto(url + '#side-by-side'); await page.waitForTimeout(90); for (const f of ['free', 'back', 'step', 'couple', 'all']) { await click(`[data-filter=${f}]`); if (await page.locator('#compare tbody tr').count() < 3) fail(`filter ${f}`); } if (await page.locator('#compare tbody tr').count() !== 15) fail('the table should have all fifteen');
  await click('#figbtn'); await click('[data-year="2027"]'); if (!/2027/.test(await page.locator('#figbtn').innerText())) fail('the year should change'); await click('[data-act=close-fig]'); if (await page.locator('#figures[open]').count()) fail('Close should close the figures');
  await page.close();
}
console.log('states: the year, the sources and the shared file');
for (const [w, h] of [[1918, 1430], [1366, 768]]) {
  const page = await open(w, h); await page.goto(url + '#states'); await ready(page); await page.waitForTimeout(400);
  const card = async k => { await page.locator(`[data-tile=${k}]`).click(); for (const m of await inspect(page)) fail(`${w} state ${k}: ${m}`); return (await page.locator('#state-card').innerText()) + ' | ' + (await page.locator('#states-src').innerText()); };
  const ids = await page.locator('[data-tile]').evaluateAll(a => a.map(n => n.dataset.tile)); if (ids.length !== 17) fail('the map should have 17 states to pick');
  for (const year of [2026, 2027]) {
    await page.locator('#figbtn').click(); await page.locator(`[data-year="${year}"]`).click(); await page.locator('[data-act=close-fig]').click();
    for (const k of ids) { const t = await card(k); if (!/Last checked \w+ \d+, 20\d\d/.test(t)) fail(`${k}: no date`); if (!await page.locator('#states-src a[href^="https://"]').count()) fail(`${k}: no source`); }
    const ny = await card('NY'), me = await card('ME'); if (!ny.includes(year === 2026 ? '$7.35 million' : '$7.59 million') || !ny.includes(`${year} estate tax exemption`)) fail(`New York, ${year}`);
    if (!/2026 estate tax exemption/.test(me) && year === 2026) fail('Maine, 2026');
  }
  await page.close();
}
{ /* the shared file gains a year: the page shows it, and still has it when the file can't be reached next time */
  const ctx = await browser.newContext({ viewport: { width: 1918, height: 1430 }, reducedMotion: 'reduce' }), page = await ctx.newPage(); page.on('pageerror', e => fail(e.message)); let up = true;
  const { STATES } = await import('../js/states.js'), f = JSON.parse(JSON.stringify(STATES)); f.ME.checked = '2027-01-05'; f.ME.estate.byYear[2027] = 7390000; f.NY.estate.method = 'new'; f.NY.checked = '2027-01-05'; f.NY.estate.byYear[2027] = 9e6;
  await page.route('**/states.json', r => up ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ states: f }) }) : r.abort());
  for (const when of ['a new file', 'the file can’t be reached']) {
    await page.goto('about:blank'); await page.goto(url + '#states'); await ready(page); await page.waitForTimeout(900); await page.locator('#figbtn').click(); await page.locator('[data-year="2027"]').click(); await page.locator('[data-act=close-fig]').click();
    await page.locator('[data-tile=ME]').click(); if (!/\$7\.39 million[\s\S]*2027 estate tax exemption/.test(await page.locator('#state-card').innerText()) || !/January 5, 2027/.test(await page.locator('#states-src').innerText())) fail(`${when}: Maine should show its new amount and date`);
    await page.locator('[data-tile=NY]').click(); if (!/\$7\.59 million/.test(await page.locator('#state-card').innerText())) fail(`${when}: a state that changed its method should be left alone`); up = false;
  }
  await ctx.close();
}
console.log('cards: keys, links and typed amounts');
{
  const page = await open(1918, 1430); await page.goto(url + '#more/upstream'); await ready(page); await page.waitForTimeout(200);
  const title = () => page.locator('#fb-h').innerText();
  if (await title() !== 'Upstream planning') fail('a link to a card should open it');
  await page.keyboard.press('ArrowRight'); if (await title() !== 'Moving to another state') fail('→ should turn to the next card');
  await page.keyboard.press('ArrowRight'); if (await title() !== 'Moving to another state') fail('→ on the last card should stay put');
  await page.keyboard.press('ArrowLeft'); if (await title() !== 'Upstream planning') fail('← should turn back');
  await page.locator('#flip-back .term').first().click(); await page.waitForTimeout(30); if (!await page.locator('#sheet[open]').count()) fail('a term on a card should open the drawer');
  await page.keyboard.press('Escape'); await page.waitForTimeout(30); if (!await page.locator('#flip[open]').count()) fail('Esc should close the drawer and leave the card');
  await page.locator('#flip-back .see a').first().click(); await page.waitForTimeout(60); if (await page.locator('dialog[open]').count() || !page.url().includes('#walk-throughs/')) fail('a related link should close the card and go there');
  await page.goto(url + '#your-estate'); await page.waitForTimeout(60);
  const est = page.locator('#est-in'), bill = () => page.locator('#e-panel').innerText();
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
  await val.click(); await page.keyboard.type('12.5'); await page.keyboard.press('Enter'); if (await val.inputValue() !== '$12.5M') fail('typing 12.5 should set $12.5 million, got ' + await val.inputValue());
  await val.click(); await page.keyboard.type('900'); await page.keyboard.press('Enter'); if (await range.inputValue() !== top) fail('a number past the end should stop at the end');
  if (!/^From /.test(await page.locator('#inputs .hint').first().innerText())) fail('out of range should say the range');
  await page.close();
}
console.log('settings: extremes of every slider, no state tax, one person');
{
  const page = await open(1918, 1430); await page.goto(url); await ready(page);
  for (const state of ['IL', 'none']) for (const s of STRATEGIES) {
    await page.goto(`${url}#walk-throughs/${s.id}`); await page.waitForTimeout(40); if (state === 'none') await page.locator('[data-state=none]').click();
    for (const end of ['min', 'max', 'def']) {
      const count = await page.locator('#inputs input[type=range]').count();
      for (let i = 0; i < count; i++) await page.locator('#inputs input[type=range]').nth(i).evaluate((n, e) => { n.dataset.def ||= n.defaultValue; n.value = e === 'def' ? n.dataset.def : n[e]; n.dispatchEvent(new Event('input', { bubbles: true })); }, end);
      const n = await page.locator('#steps button').count();
      for (let i = 0; i < n; i++) { await page.locator('#steps button').nth(i).click(); for (const m of await inspect(page)) fail(`${s.id} ${state} ${end} step ${i + 1}: ${m}`); }
    }
  }
  if (!/taxed at 40%/.test(await page.locator('#l-note').innerText())) fail('no-state setting did not reach the table');
  await page.goto(url + '#your-estate'); await page.waitForTimeout(60); await page.locator('[data-set=married]').selectOption(''); for (const m of await inspect(page)) fail(`one person: ${m}`); if (/Illinois/.test(await page.locator('#bars').textContent() + await page.locator('#bars-key').innerText())) fail('no state tax should leave Illinois out');
  for (const state of ['none', 'IL']) for (const who of ['', '1']) { await page.locator('[data-set=state]').selectOption(state); await page.locator('[data-set=married]').selectOption(who); for (const v of [1, 3, 4.2, 5, 7, 10, 13, 15, 16, 18, 20, 24, 28, 30, 31, 33, 36, 40, 44, 50, 60, 75, 90, 100, 130, 150, 200, 400, 1000]) { await page.locator('#est-in').fill(String(v)); await page.locator('#est-in').press('Enter'); for (const m of await inspect(page)) fail(`estate of ${v}, ${who ? 'married' : 'single'}, ${state}: ${m}`); } }
  await page.close();
}
console.log('motion: a step finishes before the next starts');
{
  const page = await open(1918, 1430, { motion: true }); await page.goto(`${url}#walk-throughs/flp`); await ready(page); await page.waitForTimeout(3200);
  for (let i = 0; i < 4; i++) await page.keyboard.press('PageDown');
  await page.waitForTimeout(3000); if (await at(page) !== 2) fail('four quick presses should move one step');
  await page.keyboard.press('PageDown'); await page.waitForTimeout(3000); await page.keyboard.press('PageUp'); await page.waitForTimeout(3000); if (await at(page) !== 2) fail('PageUp should go back');
  if (shots) { await page.keyboard.press('PageDown'); await page.waitForTimeout(420); await page.screenshot({ path: join(shots, 'motion-mid.png') }); }
  await page.close();
}
console.log('motion: a card turns over and back');
{
  const page = await open(1918, 1430, { motion: true }); await page.goto(url + '#more'); await ready(page); await page.waitForTimeout(600);
  const grab = async (k, ms) => { await page.waitForTimeout(ms); if (shots) await page.screenshot({ path: join(shots, `flip-${k}.png`) }); };
  await page.locator('[data-brief=self-canceling-note]').click(); await grab('1', 160); await grab('2', 180); await grab('3', 700);
  if (!await page.locator('.fb-body').isVisible()) fail('the card should be showing its back');
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); if (await page.locator('#fb-h').innerText() !== 'Private annuity') fail('→ should turn the card');
  await page.keyboard.press('Escape'); await grab('4', 300); await page.waitForTimeout(900);
  if (await page.locator('dialog[open],.card.turned').count()) fail('the card should be back in the grid');
  if (await page.evaluate(() => document.activeElement.dataset.brief) !== 'private-annuity') fail('the keyboard should land on the card that closed');
  await page.locator('[data-brief=upstream]').click(); await page.evaluate(() => { location.hash = '#states'; }); await page.waitForTimeout(1200);
  if (await page.locator('dialog[open],.card.turned').count()) fail('leaving midway should tidy up');
  await page.goto(url + '#more'); await page.waitForTimeout(700); await page.locator('[data-brief=upstream]').click(); await page.waitForTimeout(1100); if (!await page.locator('.fb-body').isVisible()) fail('a card should still open after leaving midway');
  await page.close();
}
console.log('everything outside the site blocked');
{
  const page = await open(1918, 1430, { blocked: true }); await page.goto(url); await ready(page); await page.goto(url + '#your-estate'); await page.waitForTimeout(900);
  if (!/\$40M/.test(await page.locator('#bars').textContent())) fail('blocked: the stacks are missing');
  await page.goto(`${url}#walk-throughs/grat/4`); await page.waitForTimeout(400); if (!/6%/.test(await page.locator('#l-note').innerText())) fail('blocked: built-in IRS rate missing');
  if (shots) await page.screenshot({ path: join(shots, 'blocked.png') });
  await page.close();
}
if (server) {
  console.log('a file that doesn’t arrive');
  for (const f of ['js/slabs.js', 'css/site.css']) { broken = f; cut = 2; const page = await open(1918, 1430, { blocked: true }); await page.goto(url + '#walk-throughs/flp/2'); await page.waitForTimeout(5200); if (!await page.locator('#page-walk-throughs.on').count() || await page.evaluate(() => getComputedStyle(document.body).display) !== 'grid') fail(`${f}: the page should have tried again`); await page.close(); broken = null; }
}
console.log('print');
{
  const page = await open(1100, 900); await page.goto(`${url}#walk-throughs/flp`); await ready(page); await page.waitForTimeout(200);
  if (shots) await page.pdf({ path: join(shots, 'print-flp.pdf'), format: 'Letter', landscape: true, printBackground: true });
  for (const t of ['more/self-canceling-note', 'your-estate', 'side-by-side', 'states']) { await page.goto(`${url}#${t}`); await page.waitForTimeout(150); if (shots) await page.pdf({ path: join(shots, `print-${t.replace('/', '-')}.pdf`), format: 'Letter', printBackground: true }); }
  await page.close();
}
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]); if (server) server.close();
console.log(bad ? `${bad} problem(s), ${told.size} different` : 'All passed'); process.exit(bad ? 1 : 0);
