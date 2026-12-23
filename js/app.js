import { FIGURES, capsFor, refresh, years, defaultYear, rateMonth, currentRates, monthName } from './figures.js';
import { estateTax, ilTax, grow, marginal } from './engine.js';
import { STRATEGIES, GROUPS, MORE } from './strategies.js';
import { STATE_IDS, stateIn, TILES, LAW, SOURCES } from './reference.js';
import { $, S, pct, exact, readMoney, readPct, readCount } from './format.js';
import { setup, glossary, openBrief, closeAll, anyOpen } from './panels.js';
import { calm } from './slabs.js';
import { Stage } from './stage.js';
import * as walk from './walk.js';
import { glyph, chip } from './glyphs.js';

const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const longDate = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const byId = id => STRATEGIES.find(s => s.id === id), body = document.body;

/* ---------- what the presenter has set ---------- */
const set = { state: 'IL', married: true, estate: 40e6, years: 20, growth: .06, drag: .01, year: defaultYear() };
const inputs = Object.fromEntries(STRATEGIES.map(s => [s.id, Object.fromEntries(s.inputs.map(i => [i.k, i.def]))]));
const ctx = () => ({ ...set, fig: FIGURES[set.year], caps: capsFor(set.year), rates: currentRates(), rateName: monthName(rateMonth()) });
let here = byId('flp'), step = 0, solved, steps = [], busy = false, full = false, filter = 'all', picked = 'IL', tab = '';
const solve = (s, c = ctx()) => { const p = { ...inputs[s.id] }; if (s.fix) s.fix(p); const m = s.run(c, p); return { c, p, m, steps: s.steps(m, c, p), rows: s.rows(m, c, p), sum: s.sum(m, c, p) }; };
const page = () => q('#page-' + (tab || 'opening')), presenting = () => body.classList.contains('presenting');

/* ================= The opening ================= */
/* four slabs leave one stack, cross the line and land on the other. Once, and then it rests */
const OPEN = { owners: [{ id: 'you', side: 'L', name: '' }, { id: 'family', side: 'R', name: '' }], steps: [
  { fill: { you: [[40e6, 'own']], family: [[10e6, 'heir']] }, flow: [] },
  { fill: { you: [[20e6, 'own']], family: [[30e6, 'heir']] }, flow: [{ from: 'you', to: 'family', tone: 'heir', label: '', v: 20e6 }] }] };
let first, firstTimer;
function opening(play) {
  const el = q('#scene'); first ||= new Stage(el); first.title = (g, say) => { const y = g.floor + 2.4 * g.r; return say(g.wall - 1.6 * g.r, y, 'Inside your taxable estate', 1.16 * g.r, { a: 'end', w: 500, c: '#47433c' }) + say(g.wall + 1.6 * g.r, y, 'Outside it', 1.16 * g.r, { w: 500, c: '#80591a' }); }; clearTimeout(firstTimer);
  first.set({ ...OPEN, regions: ['', ''], pace: .62, place: g => {
    const narrow = g.W / g.H < 1.9; g.w = Math.min(g.W * (narrow ? .15 : .145), g.H * .34); g.d = [g.w * .2, -g.w * .095]; g.wall = g.W * .65; g.cx = { you: g.wall - g.w * .94, family: g.wall + (g.W - g.wall) * .46 };
    g.floor = g.H - (g.H < 30 * g.r ? 4.4 : 5.9) * g.r; g.deep = g.H - g.floor; g.cap = (g.floor - 2 * g.r) * .58; g.top = 0;
  } });
  if (!play || calm) { first.still(1); return; } first.still(0); firstTimer = setTimeout(() => { if (tab === 'opening') first.step(1); }, 750);
}

/* ================= Your estate ================= */
const AMOUNTS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200].map(v => v * 1e6), LEAST = 1e6, MOST = 1e9;
function sentence() {
  q('#sentence').innerHTML = `We’re <label><span class="vh">Married or single</span><select data-set="married"><option value="1">a married couple</option><option value="">one person</option></select></label>
    with about <span class="amount"><input id="est-in" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Size of the estate. Type an amount"><select id="est-pick" aria-label="Common amounts">${AMOUNTS.map(v => `<option value="${v}">${$(v)}</option>`).join('')}</select></span> and a home in <label><span class="vh">State</span><select data-set="state"><option value="IL">Illinois</option><option value="none">a state with no estate tax</option></select></label>.
    <label class="slide"><span class="vh">Size of the estate</span><input type="range" data-set="estate" min="5000000" max="200000000" step="1000000"></label><small class="hint" id="est-hint" role="status"></small>`;
  q('[data-set=married]').value = set.married ? '1' : ''; q('[data-set=state]').value = set.state; q('[data-set=estate]').value = set.estate;
}
/* the sentence keeps to two lines: a longer one is set a little smaller */
function twoLines() { const f = q('#sentence'), s = f.querySelector('.slide'); f.style.fontSize = ''; const z = parseFloat(getComputedStyle(f).fontSize); for (let k = 1; k > .7 && s.offsetTop - f.offsetTop > 2.6 * parseFloat(getComputedStyle(f).lineHeight); k -= .04) f.style.fontSize = z * k + 'px'; }
const bigNum = (v, cls = '') => `<p class="big ${cls}${S(v).replace('.', '').length > 4 ? ' six' : ''}">${S(v)}</p>`;
function bars() {
  const c = ctx(), k = set.married ? 2 : 1, X = c.fig.fedExemption * k, later = grow(set.estate, set.growth - set.drag, 20), XL = grow(X, .025, 20);
  q('#est-in').value = exact(set.estate); q('#est-pick').value = AMOUNTS.includes(set.estate) ? set.estate : '';
  q('[data-set=estate]').setAttribute('aria-valuetext', $(set.estate)); twoLines();
  const a = estateTax(set.estate, X, set.state), b = estateTax(later, XL, set.state);
  const pile = t => [[t.heirs, 'heir', 'To family'], [t.total, 'tax', 'Estate tax', t.st]].filter(x => x[0] > 0);
  estate = { owners: [{ id: 'now', side: 'L', name: 'Today', sub: '' }, { id: 'later', side: 'L', name: 'In 20 years', sub: '' }], steps: [{ fill: { now: pile(a), later: pile(b) }, flow: [] }], marks: Object.fromEntries([['now', X], ['later', XL]].filter(x => x[1] < later)) };
  const side = (name, est, t) => `<div><p class="k">${name}</p>${t.total ? bigNum(t.total, 'tax') : '<p class="big tax mid">No tax</p>'}<p class="say">${t.total ? `estate tax, ${pct(t.total / est, 0)} of the estate` : 'under the exemption'}</p></div>`;
  q('#e-panel').innerHTML = side('Today', set.estate, a) + side('In 20 years', later, b) + '<button class="link" data-sheet="figured" aria-haspopup="dialog">How this tax is figured</button>';
  q('#bars-note').textContent = `Uses ${set.year} figures, growth of ${pct(set.growth - set.drag)} a year after income tax, and an exemption that rises 2.5% a year. ${set.married ? 'Assumes both spouses’ federal exemptions get used. ' : ''}${set.state === 'IL' ? 'Illinois taxes estates over $4 million, and spouses can’t share that amount.' : ''}`;
}
let estate, piles;
/* the two stacks: what the family gets, with the tax on top */
function stacks(how) {
  piles ||= new Stage(q('#bars')); piles.set(estate);
  q('#bars-key').innerHTML = key([['slab', `One slab is ${$(piles.unit)}`, 'heir'], ['heir', 'To family'], ...(set.state === 'IL' ? [['st', 'Illinois estate tax']] : []), ['fed', 'Federal estate tax']]);
  piles.measure(); how === 'enter' ? piles.enter(0) : piles.still(0);
}
const key = list => list.map(([t, n, as]) => `<span><img alt="" src="${chip(as || t)}">${n}</span>`).join('');
/* breaks between the two amounts, never inside one */
const two = (a, b) => `<span>${a},</span> <span>${b}</span>`;
function headline(s, r) {
  const { sum } = r;
  if (sum.text) return sum.text;
  if (!sum.counted) return sum.moved ? two(`${S(sum.moved)} outside the estate`, 'no exemption used') : `${S(sum.saved)} less tax`;
  if (Math.abs(sum.moved - sum.counted) < 1) return `${S(sum.moved)} taxed only once`;
  return two(`${S(sum.moved)} outside the estate`, `${S(sum.counted)} exemption used`);
}
function map() {
  q('#map').innerHTML = GROUPS.map(g => `<section class="group">${glyph(g.id)}<div><h3>${g.name}</h3><p>${g.line}</p></div>
    <ul>${STRATEGIES.filter(s => s.group === g.id).map(s => `<li><a href="#walk-throughs/${s.id}"><b>${s.short}</b><span>${headline(s, solve(s))}</span></a></li>`).join('')}</ul></section>`).join('');
}

/* ================= Walk-throughs ================= */
const menu = q('#menu');
function lists() { menu.innerHTML = q('#list').innerHTML = GROUPS.map(g => `<section><h3>${g.name}</h3>${STRATEGIES.filter(s => s.group === g.id).map(s => `<a href="#walk-throughs/${s.id}" data-id="${s.id}">${s.short}</a>`).join('')}</section>`).join(''); }
function openMenu(on) {
  if (on === !menu.hidden) return; menu.hidden = !on; q('#pick').setAttribute('aria-expanded', on); if (!on) return;
  const r = q('#pick').getBoundingClientRect(); menu.style.left = r.left + 'px'; menu.style.top = r.bottom + 8 + 'px'; menu.style.maxHeight = innerHeight - r.bottom - 24 + 'px';
  menu.querySelectorAll('a').forEach(a => a.dataset.id === here.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); (menu.querySelector('[aria-current]') || menu.querySelector('a')).focus({ preventScroll: true });
}
const SHARED = [{ k: 'years', label: 'Years until the estate is taxed', min: 5, max: 40, step: 1, f: v => `${v} years`, read: readCount }, { k: 'growth', label: 'Growth a year, where not set above', min: .02, max: .1, step: .005, f: v => pct(v, 2), read: readPct }];
const slider = (i, v, attr) => `<div class="range"><label for="r-${i.k}${attr === 'data-set' ? '-all' : ''}">${i.label}</label><input class="val" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${i.f(v)}" aria-label="${i.label}. Type a number"><input type="range" id="r-${i.k}${attr === 'data-set' ? '-all' : ''}" ${attr}="${i.k}" min="${i.min}" max="${i.max}" step="${i.step}" value="${v}" aria-valuetext="${i.f(v)}"><small class="hint" role="status"></small></div>`;
function shown(range, i, v) { range.value = v; range.setAttribute('aria-valuetext', i.f(v)); range.previousElementSibling.value = i.f(v); }
/* A ledger cell may wrap at its note, never inside an amount: "−$5.54 million (tax you paid for the trust)" keeps
   "−$5.54 million" on one line, so a narrow column never clips the table. */
const keepAmounts = x => String(x).replace(/(^|[\s(>])([−+-]?\$[\d.,]+(?:\s(?:million|billion|thousand))?)/g, '$1<span class="nw">$2</span>');
function recompute() {
  const r = solved = solve(here); steps = r.steps; step = Math.min(step, steps.length - 1);
  const { head, body } = r.rows;
  q('#ledger').innerHTML = `<table><thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="n"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${body.map(b => `<tr>${b.map((x, i) => i ? `<td class="n">${keepAmounts(x)}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
  q('#l-title').textContent = here.id === 'grat' ? 'Year by year' : 'With it and without it';
  const c = r.c; q('#l-how').hidden = here.group === 'couple';
  q('#l-note').textContent = here.group === 'couple'
    ? `Growth of ${pct(c.growth)} a year. ${c.state === 'IL' ? `Illinois exemption of ${$(c.fig.ilExemption)}, not indexed.` : 'No state estate tax.'} Uses ${c.year} figures.`
    : `Assumes the rest of the estate already uses the exemption, so each added dollar is taxed at ${pct(marginal(c.state))}${c.state === 'IL' ? ' (federal and Illinois combined)' : ''}. IRS rate for ${monthName(rateMonth())}: ${pct(c.rates.r7520)}.`;
  qa('[data-state]').forEach(b => b.setAttribute('aria-pressed', b.dataset.state === set.state));
}
function choose(s, at = 0) {
  here = s; full = false; layoutFull();
  { const [k, t = ''] = s.title.split(': <em>'), st = t.replace('</em>', ''); q('#w-kick').textContent = k; q('#w-title').innerHTML = st ? st[0].toUpperCase() + st.slice(1) + '.' : k; } q('#w-line').textContent = s.line; glossary(q('#w-line'), { skip: [s.id] }); q('#pick').textContent = 'Pick a strategy';
  qa('#list a').forEach(a => a.dataset.id === s.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const on = q('#list [aria-current]'), box = q('#list'); if (on.offsetTop < box.scrollTop || on.offsetTop + on.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = on.offsetTop - box.clientHeight / 3;
  q('#inputs').innerHTML = s.inputs.map(i => slider(i, inputs[s.id][i.k], 'data-in')).join('') + `<h4>Shared by every example</h4>` +
    SHARED.map(i => slider(i, set[i.k], 'data-set')).join('') +
    `<div class="segs" role="group" aria-label="State estate tax"><button data-state="IL">Illinois</button><button data-state="none">No state estate tax</button></div>`;
  q('#facts').innerHTML = `
    <section class="f-keep"><h3>What you keep</h3><ul>${s.keep.map(x => `<li>${x}</li>`).join('')}</ul></section>
    <section class="f-give"><h3>What you give up</h3><ul>${s.give.map(x => `<li>${x}</li>`).join('')}</ul></section>
    ${s.extra ? `<section class="f-extra"><h3>${s.extra().title}</h3><ul>${s.extra().items.map(x => `<li>${x}</li>`).join('')}</ul></section>` : ''}
    <section class="f-who"><h3>Who does what</h3><dl><dt>Estate attorney</dt><dd>${s.who[0]}</dd><dt>CPA</dt><dd>${s.who[1]}</dd><dt>Your advisor team</dt><dd>${s.who[2]}</dd></dl></section>
    <p class="src f-law">${s.law}</p>`;
  const seen = new Set(); qa('#facts li, #facts dd').forEach(x => glossary(x, { seen, max: 1, skip: [s.id] }));
  step = 0; recompute(); step = Math.min(at, steps.length - 1); rail(); words();
}
function rail() {
  q('#steps').innerHTML = steps.map((s, i) => `<button data-step="${i}">${s.t}</button>`).join('');
  q('#rail').innerHTML = steps.map((s, i) => `<li><button data-step="${i}">${s.t}</button></li>`).join('');
}
/* a bar in the band. A tax that is part state and part federal shows both */
const track = (v, top, tone, st = 0) => { const w = x => (x / top * 100).toFixed(2) + '%'; return `<i class="m-track">${v > 0 ? st > 0 ? `<i class="t-st" style="width:${w(st)}"></i><i class="t-fed" style="width:${w(v - st)}"></i>` : `<i class="t-${tone}" style="width:${w(Math.max(v, top * .008))}"></i>` : ''}</i>`; };
function meter(m) {
  const [a, b, r] = m, top = Math.max(a[1], b[1], 1), bar = ([l, v, t, st]) => `<div class="m-bar"><span>${l}</span><b>${S(v)}</b>${track(v, top, t, st)}</div>`;
  q('#meter').innerHTML = bar(a) + bar(b); q('#answer').innerHTML = r ? `<div class="m-big ${r[2] || ''}">${bigNum(r[1])}<span>${r[0]}</span></div>` : ''; q('#w-panel').classList.toggle('two', !r);
}
const KEYS = [['heir', 'Your family’s'], ['heirgrow', 'Growth'], ['own', 'Still counted in your estate'], ['grow', 'Growth, still counted'], ['skip', 'Moved without using exemption'], ['note', 'A promise to pay'], ['tie', 'A right or a promise'], ['st', 'Illinois tax'], ['fed', 'Federal tax'], ['charity', 'Charity']];
function legend() {
  const on = walk.tonesIn(solved), couple = here.group === 'couple'; if (on.has('back') || on.has('count')) on.add('own');
  q('#legend').innerHTML = key([['slab', `One slab is ${$(walk.unit())}`, on.has('own') ? 'own' : 'heir'], ...KEYS.filter(k => on.has(k[0])).map(([t, n]) => [t, couple && t === 'own' ? 'Still counted in the couple’s estates' : n])]);
}
function words() {
  const s = steps[step], end = step === steps.length - 1;
  q('#say-h').textContent = s.h.replace(/(\$[\d.,]+) (million|billion)/g, '$1\u00a0$2'); q('#say-p').textContent = s.say; glossary(q('#say-p'), { skip: [here.id] }); meter(s.meter);
  for (const id of ['#steps', '#rail']) qa(id + ' button').forEach((b, i) => { b.classList.toggle('done', i < step); b.style.setProperty('--p', i <= step ? '100%' : '0%'); i === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
  qa('[data-act=back]').forEach(b => { b.disabled = step === 0; }); qa('[data-act=next]').forEach(b => { b.disabled = end; });
  q('#w-panel [data-act=next]').textContent = end ? 'Next' : `Next: ${steps[step + 1].t}`;
}
let settle = 0;
/* the steps wait until the slabs have landed */
function hold(ms) { clearTimeout(settle); busy = ms > 0; if (busy) settle = setTimeout(() => { busy = false; }, ms); }
function picture(how = 'enter') { if (full) { wholeView(); return; } hold(walk.open(q('#stage'), here, solved, step, how)); const was = q('#stage').clientHeight; legend(); if (q('#stage').clientHeight !== was) hold(walk.open(q('#stage'), here, solved, step, how)); }
function go(n) {
  if (busy || n < 0 || n >= steps.length) return;
  if (full) { toggleFull(false, n); return; }
  if (n === step) return; step = n; const caps = qa('#w-panel .caption');
  if (calm) words(); else { caps.forEach(c => c.classList.add('swap')); setTimeout(() => { words(); caps.forEach(c => c.classList.remove('swap')); }, 230); }
  hold(walk.step(step)); address();
}
const address = () => { if (tab === 'walk-throughs') history.replaceState(null, '', `#walk-throughs/${here.id}${step ? '/' + (step + 1) : ''}`); };
// Full view: every step at once. The same drawing is used for printing.
const wholeView = () => { const el = q('#board'); walk.board(el, here, solved, el.clientWidth, parseFloat(getComputedStyle(document.documentElement).fontSize)); };
function layoutFull() { body.classList.toggle('fulls', full); q('#board').hidden = !full; q('#stage').hidden = full; qa('[data-act=full]').forEach(b => { b.textContent = full ? 'One step at a time' : 'Full view'; }); if (!full) q('#board').innerHTML = ''; }
function toggleFull(on = !full, n = step) { full = on; step = n; layoutFull(); words(); if (full) { hold(0); wholeView(); } else picture(); page().scrollTop = 0; address(); }
function present(on = !presenting()) {
  if (on && tab !== 'walk-throughs') { body.classList.add('presenting'); location.hash = `#walk-throughs/${here.id}${step ? '/' + (step + 1) : ''}`; return; }
  body.classList.toggle('presenting', on); openMenu(false); page().scrollTop = 0; if (full) { full = false; layoutFull(); } picture('still');
  if (on) document.activeElement.blur(); else q('#present').focus({ preventScroll: true });
}

/* ================= More, side by side, states ================= */
function more() {
  q('#more-cards').innerHTML = MORE.map(m => `<article class="card" data-card="${m.id}"><div class="card-top"><h3>${m.name}</h3><span class="use">${m.use}</span><p>${m.what}</p></div>
    <p class="c-keep"><b>You keep</b> ${m.keep}</p><p class="c-watch"><b>Watch for</b> ${m.watch}</p><p class="c-more"><button data-brief="${m.id}" aria-haspopup="dialog" aria-label="How it works: ${m.name}">How it works</button></p></article>`).join('');
  q('#law').innerHTML = LAW.map((l, i) => `<article><span>${l.when}</span><b>${l.what}</b><p>${l.text}</p><button class="how" data-law="${i}" aria-haspopup="dialog" aria-label="Why it matters: ${l.what}">Why it matters</button></article>`).join('');
}
const FILTERS = [['all', 'All fifteen', () => true], ['free', 'Little or no exemption used', (s, r) => r.sum.counted <= 1e6],
  ['back', 'Pays you, or lets you keep using it', s => ['qprt', 'grat', 'idgt', 'family-loan', 'crt', 'slat', 'marital-trust', 'credit-shelter'].includes(s.id)],
  ['step', 'Keeps a step-up in basis', s => ['portability', 'marital-trust', 'basis'].includes(s.id)], ['couple', 'For married couples', s => s.group === 'couple' || s.id === 'slat']];
function compare() {
  const all = STRATEGIES.map(s => [s, solve(s)]), top = Math.max(...all.map(([, r]) => Math.max(r.sum.moved, r.sum.counted))), on = FILTERS.find(f => f[0] === filter)[2];
  q('#chips').innerHTML = FILTERS.map(f => `<button data-filter="${f[0]}" aria-pressed="${f[0] === filter}">${f[1]}</button>`).join('');
  q('#compare').innerHTML = `<table><thead><tr><th scope="col">Strategy</th><th scope="col">What goes in</th><th scope="col" class="w">Moved outside, and exemption used</th><th scope="col" class="n">Tax avoided</th><th scope="col">What you give up</th></tr></thead><tbody>` +
    all.filter(([s, r]) => on(s, r)).map(([s, { sum }], i, a) => `<tr class="${i && a[i - 1][0].group !== s.group ? 'first' : ''}"><th scope="row"><a href="#walk-throughs/${s.id}">${s.name}</a></th><td>${sum.put}</td>
      <td class="w">${sum.moved ? `<div class="cmp"><i class="t-${s.id === 'crt' ? 'charity' : 'heir'}" style="width:${sum.moved / top * 78}%"></i><b>${S(sum.moved)}${s.id === 'crt' ? ' to charity’s trust' : ''}</b></div><div class="cmp">${sum.counted ? `<i class="t-count" style="width:${Math.max(.5, sum.counted / top * 78)}%"></i><b>${S(sum.counted)}</b>` : '<b>No exemption used</b>'}</div>` : `<span class="nomove">${sum.note}</span>`}</td>
      <td class="n big">${sum.saved ? S(sum.saved) : sum.text && sum.moved ? '' : '<span>None</span>'}${sum.text && sum.moved ? `<small>${sum.text}</small>` : sum.moved && sum.note ? `<small>${sum.note}</small>` : ''}</td><td>${s.give[0]}</td></tr>`).join('') + '</tbody></table>';
  q('#compare-note').textContent = `Each row uses that strategy’s own example and the numbers set in its walk-through, so compare the gap between the bars, not one row with another. Values are after ${set.years} years at ${pct(set.growth)} where a strategy doesn’t set its own, ${set.state === 'IL' ? 'for an Illinois resident' : 'with no state estate tax'}.`;
}
function states() {
  const all = Object.fromEntries(STATE_IDS.map(k => [k, stateIn(k, set.year)]));
  q('#tiles').innerHTML = Object.entries(TILES).map(([k, [x, y]]) => { const s = all[k], at = `grid-area:${y + 1}/${x + 1}`;
    return s ? `<button class="tile ${s.est && s.inh ? 'b' : s.est ? 'e' : 'i'}" data-tile="${k}" style="${at}" aria-label="${s.n}" aria-pressed="${k === picked}">${k}<em>${s.est ? S(s.est[0]) : s.inh[1] + '%'}</em></button>` : `<span class="tile" style="${at}">${k}</span>`; }).join('');
  q('#tile-key').innerHTML = '<span><i class="tile e"></i>Estate tax</span><span><i class="tile i"></i>Inheritance tax</span><span><i class="tile b"></i>Both</span>';
  const F = FIGURES[set.year].fedExemption, s = all[picked], r = (a, b) => a === b ? `${a}%` : `${a}% to ${b}%`;
  q('#state-card').innerHTML = `<div class="sc-name"><h2>${s.n}</h2>${s.note ? `<p>${s.note}</p>` : ''}<p class="sc-how">${s.est ? `<button class="link" data-sheet="${picked === 'IL' ? 'illinois' : 'state-estate'}" aria-haspopup="dialog">${picked === 'IL' ? 'How Illinois figures its tax' : 'How a state estate tax works'}</button>` : ''}${s.inh ? '<button class="link" data-sheet="inheritance" aria-haspopup="dialog">How an inheritance tax works</button>' : ''}</p></div>` +
    (s.est ? `<div class="sc-big"><b>${$(s.est[0])}</b><span>${s.est[3]} estate tax exemption</span>${s.est[3] < set.year ? `<p>${set.year} isn’t published yet.</p>` : ''}</div><div class="sc-big"><b>${r(s.est[1], s.est[2])}</b><span>estate tax rate</span></div>` : '') +
    (s.inh ? `<div class="sc-big"><b>${r(s.inh[0], s.inh[1])}</b><span>inheritance tax rate</span><p>${s.inh[2]}.</p></div>` : '') +
    (s.est && s.est[0] < F ? `<div class="sc-big sc-gap"><b>${$(F - s.est[0])}</b><p>of a ${exact(F)} estate is past ${s.n}’s exemption, even though no federal tax is due.</p></div>` : '');
  const list = Object.entries(all).filter(([, v]) => v.est).sort((a, b) => a[1].est[0] - b[1].est[0]);
  q('#thresholds').innerHTML = `<div class="th">${list.map(([k, v]) => `<div class="${k === picked ? 'on' : ''}"><span>${v.n}</span><i class="t-st" style="width:${v.est[0] / F * 100}%"></i><b>${S(v.est[0])}</b></div>`).join('')}<div class="fed"><span>Federal</span><i class="t-fed" style="width:100%"></i><b>${S(F)}</b></div></div>`;
  q('#il').innerHTML = `<table><thead><tr><th scope="col">Estate</th><th scope="col" class="n">Illinois tax</th><th scope="col" class="n">Share of the estate</th></tr></thead><tbody>${[4e6, 5e6, 6e6, 8e6, 10e6, 15e6, 20e6, 30e6, 50e6].map(v => { const t = ilTax(v); return `<tr><th scope="row">${$(v)}</th><td class="n">${t ? $(t) : 'None'}</td><td class="n">${t ? pct(t / v) : '–'}</td></tr>`; }).join('')}</tbody></table>
    <p class="src">The first $1 million over $4 million costs about 29 cents on the dollar. Illinois has no gift tax, but taxable lifetime gifts count toward the $4 million.</p>`;
  const late = list.filter(([, v]) => v.est[3] < set.year).map(([, v]) => v.n).sort();
  q('#states-src').innerHTML = `Source: ${s.sources.map(x => `<a href="${x.u}" target="_blank" rel="noopener">${x.t}</a>`).join(' and ')}. Last checked ${longDate(s.checked)}. Pick another state for its source. Illinois amounts follow the Attorney General’s method.${late.length ? ` ${late.join(' and ')} ${late.length > 1 ? 'haven’t' : 'hasn’t'} published ${set.year} amounts yet, so ${late.length > 1 ? 'their latest are' : 'its latest is'} shown.` : ''}`;
}

/* ================= Figures and sources ================= */
function figures() {
  const f = FIGURES[set.year], k = capsFor(set.year), r = currentRates(), m = rateMonth();
  q('#figbtn').innerHTML = `${set.year} figures <span>IRS rate ${pct(r.r7520)}</span>`;
  q('#figures').innerHTML = `<div class="dlg-head"><h2 id="fig-h">Figures and sources</h2><button class="btn plain" data-act="close-fig">Close</button></div>
    <div class="segs" role="group" aria-label="Year">${years().map(y => `<button data-year="${y}" aria-pressed="${y === set.year}">${y}</button>`).join('')}</div>
    <table><tbody><tr><th scope="row">Federal exemption, per person</th><td class="n">${$(f.fedExemption)}</td></tr><tr><th scope="row">Generation-skipping exemption</th><td class="n">${$(f.gstExemption)}</td></tr><tr><th scope="row">Yearly gift limit, per person</th><td class="n">${$(f.annualExclusion)}</td></tr><tr><th scope="row">Illinois exemption</th><td class="n">${$(f.ilExemption)}</td></tr><tr><th scope="row">Yearly gift limit, to a non-citizen spouse</th><td class="n">${$(k.nonCitizenGift)}</td></tr><tr><th scope="row">Special-use valuation, largest reduction</th><td class="n">${$(k.specialUse)}</td></tr></tbody></table>
    <p class="src">${f.source}. Last checked ${longDate(f.lastVerified)}.</p>
    <h3>IRS rates for ${monthName(m)}</h3>
    <table><tbody><tr><th scope="row">Section 7520 rate (GRATs, home trusts, charitable trusts)</th><td class="n">${pct(r.r7520)}</td></tr><tr><th scope="row">Loans up to 3 years</th><td class="n">${pct(r.short, 2)}</td></tr><tr><th scope="row">Loans over 3 and up to 9 years</th><td class="n">${pct(r.mid, 2)}</td></tr><tr><th scope="row">Loans over 9 years</th><td class="n">${pct(r.long, 2)}</td></tr></tbody></table>
    <p class="src">${r.ruling}, annual compounding. The IRS sets these each month, and this guide updates with them.</p>
    <h3>Sources</h3><ul class="sources">${SOURCES.map(([a, b, u]) => `<li><b>${a}</b> ${u ? `<a href="${u}" target="_blank" rel="noopener">${b}</a>` : b}</li>`).join('')}</ul>`;
}

/* ================= Screens, clicks and keys ================= */
const CLOSE = `<p><strong>About these examples.</strong> Every figure is a simplified illustration with steady growth and no fees. Real results depend on appraisals, interest rates, investment returns, how long you live and how carefully the documents are followed. Federal and state law can change, and some of these strategies can’t be undone.</p><p>Estate and trust work should be done with a qualified estate attorney and CPA, alongside your advisor team. For wills, trusts, probate and beneficiary forms, see <a href="https://devanaire02.github.io/estate-planning-toolbox/" target="_blank" rel="noopener">The Estate Planning Toolbox</a>.</p>`;
const LEGAL = `Educational illustration · Not tax or investment advice · ${new Date().getFullYear()}`;
const DRAW = { opening: () => {}, 'your-estate': map, 'walk-throughs': () => {}, more: () => {}, 'side-by-side': compare, states };
/* the picture on the screen we're on. how: 'enter' brings it in; anything else shows it at once */
function draw(how = 'enter') { if (tab === 'opening') opening(how === 'enter'); else if (tab === 'walk-throughs') picture(how); else if (tab === 'your-estate') stacks(how); }
function route() {
  const [t, id, n] = location.hash.slice(1).split('/'), next = !t ? 'opening' : t !== 'opening' && DRAW[t] ? t : 'your-estate', was = tab, changed = next !== tab;
  closeAll(); openMenu(false); tab = next; if (changed && was) { const old = q('#page-' + was); old.classList.remove('on'); old.inert = true; }
  qa('.tabs a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (tab !== 'walk-throughs') body.classList.remove('presenting');
  body.dataset.tab = tab; qa('#band>[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(tab); }); q('#band').hidden = !q('#band>:not([hidden])');
  bars(); DRAW[tab]();
  if (tab === 'walk-throughs') { const s = byId(id) || here; choose(s, Math.max(0, (parseInt(n, 10) || (s === here && !id ? step + 1 : 1)) - 1)); }
  const p = page(); p.inert = false; p.classList.add('on'); if (changed || tab === 'walk-throughs') p.scrollTop = 0;
  draw(); if (tab === 'more' && id) openBrief(id, false);
}
function again() { if (tab === 'walk-throughs') { recompute(); words(); picture('still'); } else { bars(); DRAW[tab](); if (tab === 'your-estate') stacks(); } }
function refreshAll() { figures(); again(); }

function setInput(i, v) {                  // one walk-through's own number
  inputs[here.id][i.k] = v; if (here.fix) here.fix(inputs[here.id]);
  for (const n of here.inputs) shown(q(`[data-in=${n.k}]`), n, inputs[here.id][n.k]);
  again();
}
function setShared(k, v) {                 // a number every example uses
  set[k] = v; const i = SHARED.find(x => x.k === k);
  if (i) shown(q(`[data-set=${k}]`), i, v);
  if (k === 'estate') { q('[data-set=estate]').value = v; for (const id of ['portability', 'credit-shelter', 'marital-trust']) inputs[id].estate = Math.min(150e6, Math.max(10e6, v)); }
  if (tab === 'walk-throughs') again(); else { bars(); if (tab === 'your-estate') { if (k !== 'estate') map(); stacks(); } }
}
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.type === 'range') (t.closest('.range') ? t.closest('.range').querySelector('.hint') : q('#est-hint')).textContent = '';
  if (d.in) setInput(here.inputs.find(x => x.k === d.in), +t.value);
  else if (d.set) setShared(d.set, d.set === 'married' ? !!t.value : d.set === 'state' ? t.value : +t.value);
  else if (t.id === 'est-pick') { q('#est-hint').textContent = ''; setShared('estate', +t.value); if (tab === 'your-estate') map(); }
});
// Typed numbers count when you press Enter or leave the box. Anything out of range moves to the nearest end and says so.
function typed(t) {
  if (t.id === 'est-in') {
    const v = readMoney(t.value), ok = v > 0, w = ok ? Math.round(Math.min(MOST, Math.max(LEAST, v))) : set.estate;
    q('#est-hint').textContent = !ok ? 'Type an amount, such as 25 million or 12,500,000.' : w !== Math.round(v) ? 'Amounts from $1 million to $1 billion work here.' : '';
    setShared('estate', w); if (tab === 'your-estate') map();
  } else {
    const range = t.nextElementSibling, own = range.dataset.in, i = own ? here.inputs.find(x => x.k === own) : SHARED.find(x => x.k === range.dataset.set);
    const v = i.read(t.value), now = own ? inputs[here.id][i.k] : set[i.k], w = isNaN(v) ? now : Math.min(i.max, Math.max(i.min, v));
    if (own) setInput(i, w); else setShared(i.k, w);
    range.nextElementSibling.textContent = w !== v ? `From ${i.f(i.min)} to ${i.f(i.max)}` : '';
  }
}
const box = t => t.matches && t.matches('#est-in,.val');
document.addEventListener('focusin', e => { if (box(e.target)) { e.target.dataset.was = e.target.value; e.target.select(); } });
document.addEventListener('change', e => { if (box(e.target)) typed(e.target); });
q('#sentence').addEventListener('submit', e => e.preventDefault());
document.addEventListener('change', e => { if (e.target.dataset.set === 'estate' && tab === 'your-estate') map(); });
document.addEventListener('click', e => {
  if (!menu.hidden && !e.target.closest('#menu,#pick')) openMenu(false);
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.step) go(+d.step); else if (d.act === 'next') go(step + 1); else if (d.act === 'back') go(step - 1);
  else if (b.id === 'pick') openMenu(menu.hidden);
  else if (d.act === 'full') toggleFull(); else if (d.act === 'present') present();
  else if (d.state) { set.state = d.state; q('[data-set=state]').value = d.state; refreshAll(); }
  else if (d.filter) { filter = d.filter; compare(); q(`[data-filter=${filter}]`).focus(); }
  else if (d.tile) { picked = d.tile; states(); q(`[data-tile=${picked}]`).focus({ preventScroll: true }); }
  else if (d.year) { set.year = +d.year; refreshAll(); q(`[data-year="${set.year}"]`).focus(); }
  else if (b.id === 'figbtn') q('#figures').showModal(); else if (d.act === 'close-fig') q('#figures').close();
  if ((d.step || d.act === 'next' || d.act === 'back') && e.detail) b.blur();      // so Space keeps moving the steps
});
q('#figures').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
document.addEventListener('keydown', e => {
  const t = e.target;
  if (!menu.hidden) { const a = [...menu.querySelectorAll('a')], i = a.indexOf(document.activeElement); if (e.key === 'Escape') { openMenu(false); q('#pick').focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); a[(i + (e.key === 'ArrowDown' ? 1 : a.length - 1)) % a.length].focus(); } return; }
  if (box(t) && e.key === 'Enter') { t.blur(); return; }      // and Space goes back to moving the steps
  if (box(t) && e.key === 'Escape') { t.value = t.dataset.was; t.blur(); return; }
  if (tab !== 'walk-throughs' || anyOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  const field = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName), onButton = t.closest && t.closest('button,a');
  const k = e.key;
  if (k === 'PageDown' || (k === 'ArrowRight' && !field) || (k === ' ' && !field && !onButton)) { e.preventDefault(); go(step + 1); }
  else if (k === 'PageUp' || (k === 'ArrowLeft' && !field)) { e.preventDefault(); go(step - 1); }
  else if ((k === 'f' || k === 'F') && !field) toggleFull();
  else if ((k === 'p' || k === 'P') && !field) present();
  else if (k === 'Escape') { if (full) toggleFull(false); else if (presenting()) present(false); }
});
addEventListener('hashchange', route);
q('#home').addEventListener('click', e => { e.preventDefault(); if (presenting()) present(false); if (location.hash && location.hash !== '#') location.hash = ''; else route(); scrollTo(0, 0); });
let wait;
/* paper has its own width, so the picture is drawn again to fit it, and put back after */
const paper = on => { if (tab !== 'your-estate' || !piles) return; piles.size = on ? { W: 1100, H: 320, r: 15 } : null; piles.measure(); piles.still(0); };
addEventListener('beforeprint', () => { paper(true); if (tab === 'walk-throughs' && !full) walk.board(q('#board'), here, solved, 1000, 15, 2); });
addEventListener('afterprint', () => { paper(false); if (!full) q('#board').innerHTML = ''; });

/* the mark in the corner, drawn the same way as on Estate Plan, Connected */
q('#seal').innerHTML = [[46, 12], [36, 12], [26, 12]].map(([r, n], k) => { let d = ''; for (let i = 0; i <= 720; i++) { const a = i / 720 * 2 * Math.PI, z = r + 5 * Math.cos(n * a + k * Math.PI); d += `${i ? 'L' : 'M'}${(z * Math.cos(a)).toFixed(2)} ${(z * Math.sin(a)).toFixed(2)}`; } return `<path d="${d}"/>`; }).join('');
qa('[data-about]').forEach(e => { e.innerHTML = `${CLOSE}<p>${LEGAL}</p>`; }); qa('[data-foot]').forEach(e => { e.textContent = LEGAL; });
function start() {
  setup(ctx); lists(); sentence(); figures(); more(); glossary(q('#page-side-by-side .lead')); glossary(q('#page-your-estate .map-head p')); route(); let w0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (innerWidth === w0 && innerHeight === h0) return; w0 = innerWidth; h0 = innerHeight; clearTimeout(wait); wait = setTimeout(() => { openMenu(false); twoLines(); draw('still'); }, 120); });
  refresh().then(changed => { if (changed) { set.year = years().includes(set.year) ? set.year : defaultYear(); refreshAll(); } });
}
/* wait for the type, so nothing is measured with the wrong letters, but never for long */
Promise.race([Promise.all(['300 40px Newsreader', 'italic 300 40px Newsreader', '400 16px Archivo', '500 16px Archivo'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1800))]).then(start, start);
