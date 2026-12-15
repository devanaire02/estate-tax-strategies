import { FIGURES, capsFor, refresh, years, defaultYear, rateMonth, currentRates, monthName } from './figures.js';
import { estateTax, ilTax, grow, marginal } from './engine.js';
import { STRATEGIES, GROUPS, MORE } from './strategies.js';
import { Stage, scales, passesOver } from './stage.js';
import { STATES, TILES, LAW, SOURCES, STATES_CHECKED, STATES_SOURCE } from './reference.js';
import { $, S, pct, exact, readMoney, readPct, readCount } from './format.js';
import { setup, glossary, openBrief, closeAll, anyOpen } from './panels.js';

const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)'), side = matchMedia('(min-aspect-ratio:3/2) and (max-height:1000px) and (min-width:821px)');
const longDate = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const byId = id => STRATEGIES.find(s => s.id === id);
const SETTLE = 1150;                      // a step finishes moving before the next can start

/* ---------- what the presenter has set ---------- */
const set = { state: 'IL', married: true, estate: 40e6, years: 20, growth: .06, drag: .01, year: defaultYear() };
const inputs = Object.fromEntries(STRATEGIES.map(s => [s.id, Object.fromEntries(s.inputs.map(i => [i.k, i.def]))]));
const ctx = () => ({ ...set, fig: FIGURES[set.year], caps: capsFor(set.year), rates: currentRates(), rateName: monthName(rateMonth()) });
let here = byId('flp'), step = 0, steps = [], tops = [], busy = false, full = false, filter = 'all', picked = 'IL';
const stage = new Stage(q('#stage'));

const solve = (s, c = ctx()) => { const p = { ...inputs[s.id] }; if (s.fix) s.fix(p); const m = s.run(c, p); return { c, p, m, steps: s.steps(m, c, p), rows: s.rows(m, c, p), sum: s.sum(m, c, p) }; };
const regions = s => s.group === 'couple' ? ['Inside the couple’s taxable estates', 'Outside them'] : ['Inside your taxable estate', 'Outside it'];

/* ================= Your estate ================= */
const AMOUNTS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200].map(v => v * 1e6), LEAST = 1e6, MOST = 1e9;
function sentence() {
  q('#sentence').innerHTML = `We’re <label class="pickline"><span class="vh">Married or single</span><select data-set="married"><option value="1">a married couple</option><option value="">one person</option></select></label>
    with about <span class="amount"><input id="est-in" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Size of the estate. Type an amount"><select id="est-pick" aria-label="Common amounts">${AMOUNTS.map(v => `<option value="${v}">${$(v)}</option>`).join('')}</select></span> and a home in <label class="pickline"><span class="vh">State</span><select data-set="state"><option value="IL">Illinois</option><option value="none">a state with no estate tax</option></select></label>.
    <label class="slide"><span class="vh">Size of the estate</span><input type="range" data-set="estate" min="5000000" max="200000000" step="1000000"></label><small class="hint" id="est-hint" role="status"></small>`;
  q('[data-set=married]').value = set.married ? '1' : ''; q('[data-set=state]').value = set.state; q('[data-set=estate]').value = set.estate;
}
function bars() {
  const c = ctx(), k = set.married ? 2 : 1, X = c.fig.fedExemption * k, later = grow(set.estate, set.growth - set.drag, 20), XL = grow(X, .025, 20);
  q('#est-in').value = exact(set.estate); q('#est-pick').value = AMOUNTS.includes(set.estate) ? set.estate : '';
  q('[data-set=estate]').setAttribute('aria-valuetext', $(set.estate));
  const a = estateTax(set.estate, X, set.state), b = estateTax(later, XL, set.state), w = v => (v / later * 100).toFixed(2) + '%';
  const row = (name, est, ex, t) => `<div class="bar-row"><div class="bar-name"><b>${name}</b><span>${$(est)}</span></div>
    <div class="bar-track"><div class="bar-fill" style="width:${w(est)}">
      <i class="t-heir" style="flex-grow:${t.heirs}"></i>${t.st > 0 ? `<i class="t-st" style="flex-grow:${t.st}"></i>` : ''}${t.fed > 0 ? `<i class="t-tax" style="flex-grow:${t.fed}"></i>` : ''}</div>
      ${ex < later ? `<div class="ex" style="left:${w(ex)}"><span>${S(ex)} exemption</span></div>` : ''}</div>
    <div class="bar-tax ${t.total ? '' : 'none'}"><b>${t.total ? $(t.total) : 'No tax'}</b><span>${t.total ? `estate tax, ${pct(t.total / est, 0)} of the estate` : 'under the exemption'}</span></div></div>`;
  q('#bars').innerHTML = row('Today', set.estate, X, a) + row('In 20 years', later, XL, b) +
    `<div class="key"><span class="k-heir">To family</span>${set.state === 'IL' ? '<span class="k-st">Illinois estate tax</span>' : ''}<span class="k-tax">Federal estate tax</span></div>`;
  q('#bars-note').textContent = `Uses ${set.year} figures, growth of ${pct(set.growth - set.drag)} a year after income tax, and an exemption that rises 2.5% a year. ${set.married ? 'Assumes both spouses’ federal exemptions get used. ' : ''}${set.state === 'IL' ? 'Illinois taxes estates over $4 million, and spouses can’t share that amount.' : ''}`;
}

// One small drawing per group: what each kind of strategy does to the line.
const GLYPH = {
  couple: '<rect class="o" x="8" y="10" width="22" height="18"/><rect class="o" x="8" y="36" width="22" height="18"/><path class="a" d="M34 19h41m-6-6l6 6-6 6"/><rect class="h" x="82" y="10" width="22" height="18"/>',
  simple: '<rect class="o" x="8" y="14" width="34" height="40"/><circle class="h" cx="72" cy="16" r="4"/><circle class="h" cx="86" cy="26" r="4"/><circle class="h" cx="73" cy="35" r="4"/><circle class="h" cx="89" cy="44" r="4"/><circle class="h" cx="75" cy="53" r="4"/>',
  discount: '<rect class="o" x="8" y="14" width="10" height="40"/><path class="a" d="M24 34h40m-6-6l6 6-6 6"/><rect class="h" x="70" y="14" width="38" height="40"/><rect class="c" x="70" y="30" width="38" height="24"/>',
  freeze: '<rect class="o" x="8" y="26" width="36" height="28"/><path class="h" d="M70 54V48L108 14V54z"/>',
  exempt: '<rect class="c" x="10" y="22" width="32" height="32"/><rect class="g" x="68" y="10" width="42" height="44"/><rect class="h" x="68" y="30" width="28" height="24"/>',
  charity: '<rect class="o" x="8" y="10" width="16" height="44"/><path class="a" d="M29 20h35m-6-6l6 6-6 6M29 44h35m-6-6l6 6-6 6"/><rect class="s" x="70" y="10" width="36" height="20"/><rect class="h" x="70" y="34" width="36" height="20"/>',
  basis: '<rect class="o" x="8" y="18" width="30" height="32"/><rect class="h" x="80" y="18" width="30" height="32"/><path class="a" d="M42 26h34m-6-6l6 6-6 6M76 43H42m6-6l-6 6 6 6"/>'
};
const glyph = id => `<svg class="glyph" viewBox="0 0 118 64" aria-hidden="true"><rect class="gi" width="59" height="64"/><rect class="go" x="59" width="59" height="64"/>${GLYPH[id]}<path class="gl" d="M59 0v64"/></svg>`;
function headline(s, r) {
  const { sum } = r;
  if (sum.text) return sum.text;
  if (!sum.counted) return sum.moved ? `${S(sum.moved)} moves, none counted` : `${S(sum.saved)} less tax`;
  if (Math.abs(sum.moved - sum.counted) < 1) return `${S(sum.moved)} taxed only once`;
  return `${S(sum.moved)} moves, ${S(sum.counted)} counted`;
}
function map() {
  q('#map').innerHTML = GROUPS.map(g => `<section class="group">${glyph(g.id)}<div><h3>${g.name}</h3><p>${g.line}</p></div>
    <ul>${STRATEGIES.filter(s => s.group === g.id).map(s => `<li><a href="#walk-throughs/${s.id}"><b>${s.short}</b><span>${headline(s, solve(s))}</span></a></li>`).join('')}</ul></section>`).join('');
}

/* ================= Walk-throughs ================= */
function lists() {
  q('#side').innerHTML = GROUPS.map(g => `<h3>${g.name}</h3><ul>${STRATEGIES.filter(s => s.group === g.id).map(s => `<li><a href="#walk-throughs/${s.id}" data-id="${s.id}">${s.short}</a></li>`).join('')}</ul>`).join('');
  const o = GROUPS.map(g => `<optgroup label="${g.name}">${STRATEGIES.filter(s => s.group === g.id).map(s => `<option value="${s.id}">${s.short}</option>`).join('')}</optgroup>`).join('');
  q('#pick').innerHTML = q('#p-pick').innerHTML = o;
}
function size() {
  const box = q('#viz'), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, r = box.getBoundingClientRect();
  return { w: Math.max(300, box.clientWidth) / rem, h: Math.max(200, r.height) / rem };
}
function open(s, at = 0) {
  here = s; if (full) toggleFull(false);
  q('#w-title').innerHTML = s.title; q('#w-line').textContent = s.line; glossary(q('#w-line'), { skip: [s.id] }); q('#p-title').textContent = s.name;
  q('#pick').value = q('#p-pick').value = s.id;
  qa('#side a').forEach(a => a.dataset.id === s.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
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
  step = 0; recompute(); rail(); step = Math.min(at, steps.length - 1); level(); draw(false); go(step, false);
}
const SHARED = [{ k: 'years', label: 'Years until the estate is taxed', min: 5, max: 40, step: 1, f: v => `${v} years`, read: readCount }, { k: 'growth', label: 'Growth a year, where not set above', min: .02, max: .1, step: .005, f: v => pct(v, 2), read: readPct }];
const slider = (i, v, attr) => `<div class="range"><label for="r-${i.k}${attr === 'data-set' ? '-all' : ''}">${i.label}</label><input class="val" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${i.f(v)}" aria-label="${i.label}. Type a number"><input type="range" id="r-${i.k}${attr === 'data-set' ? '-all' : ''}" ${attr}="${i.k}" min="${i.min}" max="${i.max}" step="${i.step}" value="${v}" aria-valuetext="${i.f(v)}"><small class="hint" role="status"></small></div>`;
function shown(range, i, v) { range.value = v; range.setAttribute('aria-valuetext', i.f(v)); range.previousElementSibling.value = i.f(v); }
function recompute() {
  const r = solve(here); steps = r.steps; tops = scales(steps); step = Math.min(step, steps.length - 1);
  const { head, body } = r.rows;
  q('#ledger').innerHTML = `<table><thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="n"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${body.map(b => `<tr>${b.map((x, i) => i ? `<td class="n">${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
  q('#l-title').textContent = here.id === 'grat' ? 'Year by year' : 'With it and without it';
  const c = r.c; q('#l-how').hidden = here.group === 'couple';
  q('#l-note').textContent = here.group === 'couple'
    ? `Growth of ${pct(c.growth)} a year. ${c.state === 'IL' ? `Illinois exemption of ${$(c.fig.ilExemption)}, not indexed.` : 'No state estate tax.'} Uses ${c.year} figures.`
    : `Assumes the rest of the estate already uses the exemption, so each added dollar is taxed at ${pct(marginal(c.state))}${c.state === 'IL' ? ' (federal and Illinois combined)' : ''}. IRS rate for ${monthName(rateMonth())}: ${pct(c.rates.r7520)}.`;
  qa('[data-state]').forEach(b => b.setAttribute('aria-pressed', b.dataset.state === set.state));
}
function rail() {
  q('#rail').style.setProperty('--n', steps.length);
  q('#rail').innerHTML = steps.map((s, i) => `<button data-step="${i}" class="${s.risk ? 'r' : ''}"><b>${i + 1}</b><span>${s.t}</span></button>`).join('');
}
function draw(animate) { const t = here.tanks(); stage.build(t, passesOver(t, steps), size(), regions(here)); stage.show(steps[step], tops[step], animate); }
// Hold the caption at the height of its longest step, so nothing jumps between clicks.
function level() {
  const cap = q('.caption'), at = step; let h = 0; cap.style.minHeight = '';
  steps.forEach((_, i) => { step = i; words(); h = Math.max(h, cap.firstElementChild.offsetHeight + (side.matches ? q('#meter').offsetHeight + 24 : 0), side.matches ? 0 : q('#meter').offsetHeight); });
  const s = getComputedStyle(cap); cap.style.minHeight = Math.ceil(h + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + 2) + 'px'; step = at; words();
}
const meterHtml = m => {
  const [a, b, r] = m, top = Math.max(a[1], b[1], 1);
  const bar = ([l, v, t]) => `<div class="m-bar"><span>${l}</span><b>${$(v)}</b><i class="m-track"><i class="t-${t}" style="width:${Math.max(v > 0 ? .8 : 0, v / top * 100)}%"></i></i></div>`;
  return `<div class="m-bars">${bar(a)}${bar(b)}</div>${r ? `<div class="m-big ${r[2] || ''}"><b>${$(r[1])}</b><span>${r[0]}</span></div>` : ''}`;
};
function words() {
  const s = steps[step];
  q('#say-h').textContent = s.h; q('#say-p').textContent = s.say; glossary(q('#say-p'), { skip: [here.id] }); q('#meter').innerHTML = meterHtml(s.meter);
  q('.caption').classList.toggle('risk', !!s.risk);
  qa('#rail button').forEach((b, i) => { b.classList.toggle('done', i < step); i === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
  q('[data-act=back]').disabled = step === 0; q('[data-act=next]').disabled = step === steps.length - 1;
  q('[data-act=next]').textContent = step === steps.length - 1 ? 'Next' : `Next: ${steps[step + 1].t}`;
}
function go(n, animate = true) {
  if (busy || n < 0 || n >= steps.length) return;
  if (full) toggleFull(false);
  step = n; const move = animate && !still.matches;
  const cap = q('.caption');
  if (move) {
    busy = true; cap.classList.add('swap');
    setTimeout(() => { words(); cap.classList.remove('swap'); }, 240);
    setTimeout(() => { busy = false; }, SETTLE);
  } else words();
  stage.show(steps[step], tops[step], move);
  if (tab === 'walk-throughs') history.replaceState(null, '', `#walk-throughs/${here.id}${step ? '/' + (step + 1) : ''}`);
}
// Full view: every step at once. The same pictures are used for printing.
function board() {
  const r = solve(here), mx = scales(r.steps), t = here.tanks();
  q('#board').innerHTML = r.steps.map((s, i) => `<figure class="${s.risk ? 'risk' : ''}"><svg></svg><figcaption><h4><span>${i + 1}</span> ${s.h}</h4><p>${s.say}</p></figcaption></figure>`).join('');
  qa('#board svg').forEach((svg, i) => { const g = new Stage(svg); g.build(t, passesOver(t, r.steps), { w: 900, h: 400 }, regions(here)); g.show(r.steps[i], mx[i], false); });
}
function toggleFull(on = !full) {
  full = on; q('#book').classList.toggle('full', full); q('[data-act=full]').textContent = full ? 'One step at a time' : 'Full view';
  if (full) board(); else { q('#board').innerHTML = ''; draw(false); }
}
function present(on = !document.body.classList.contains('present')) {
  document.body.classList.toggle('present', on); if (full) toggleFull(false); level(); draw(false);
  if (on) { q('#book').scrollIntoView({ block: 'nearest' }); q('[data-act=next]').focus({ preventScroll: true }); } else q('#present').focus({ preventScroll: true });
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
  q('#tiles').innerHTML = Object.entries(TILES).map(([k, [x, y]]) => { const s = STATES[k], cls = s ? (s.est && s.inh ? 'both' : s.est ? 'est' : 'inh') : 'no';
    return s ? `<button class="${cls}" data-tile="${k}" style="grid-area:${y + 1}/${x + 1}" aria-label="${s.n}" aria-pressed="${k === picked}">${k}</button>` : `<span class="no" style="grid-area:${y + 1}/${x + 1}">${k}</span>`; }).join('');
  q('#tile-key').innerHTML = '<span class="k-est">Estate tax</span><span class="k-inh">Inheritance tax</span><span class="k-both">Both</span><span class="k-no">Neither</span>';
  const F = FIGURES[2026].fedExemption, s = STATES[picked], r = (a, b) => a === b ? `${a}%` : `${a}% to ${b}%`;
  q('#state-card').innerHTML = `<h2>${s.n}</h2>` + (s.est ? `<div class="sc-big"><b>${$(s.est[0])}</b><span>estate tax exemption</span></div><div class="sc-big two"><b>${r(s.est[1], s.est[2])}</b><span>estate tax rate</span></div>` : '') +
    (s.inh ? `<div class="sc-big two"><b>${r(s.inh[0], s.inh[1])}</b><span>inheritance tax rate</span></div><p>${s.inh[2]}.</p>` : '') + (s.note ? `<p>${s.note}</p>` : '') +
    (s.est && s.est[0] < F ? `<div class="sc-gap"><b>${$(F - s.est[0])}</b><p>of a ${$(F)} estate is past ${s.n}’s exemption, even though no federal tax is due.</p></div>` : '') +
    `<p class="sc-how">${s.est ? `<button class="how" data-sheet="${picked === 'IL' ? 'illinois' : 'state-estate'}" aria-haspopup="dialog">${picked === 'IL' ? 'How Illinois figures its tax' : 'How a state estate tax works'}</button>` : ''}${s.inh ? '<button class="how" data-sheet="inheritance" aria-haspopup="dialog">How an inheritance tax works</button>' : ''}</p>`;
  const list = Object.entries(STATES).filter(([, v]) => v.est).sort((a, b) => a[1].est[0] - b[1].est[0]);
  q('#thresholds').innerHTML = `<div class="th">${list.map(([k, v]) => `<div class="${k === picked ? 'on' : ''}"><span>${v.n}</span><i><i style="width:${v.est[0] / F * 100}%"></i></i><b>${S(v.est[0])}</b></div>`).join('')}<div class="fed"><span>Federal</span><i><i style="width:100%"></i></i><b>${S(F)}</b></div></div>`;
  q('#il').innerHTML = `<table><thead><tr><th scope="col">Estate</th><th scope="col" class="n">Illinois tax</th><th scope="col" class="n">Share of the estate</th></tr></thead><tbody>${[4e6, 5e6, 6e6, 8e6, 10e6, 15e6, 20e6, 30e6, 50e6].map(v => { const t = ilTax(v); return `<tr><th scope="row">${$(v)}</th><td class="n">${t ? $(t) : 'None'}</td><td class="n">${t ? pct(t / v) : '–'}</td></tr>`; }).join('')}</tbody></table>
    <p class="src">The first $1 million over $4 million costs about 29 cents on the dollar. Illinois has no gift tax, but taxable lifetime gifts count toward the $4 million.</p>`;
  q('#states-src').innerHTML = `Source: <a href="${STATES_SOURCE.url}" target="_blank" rel="noopener">${STATES_SOURCE.text}</a>. Illinois amounts follow the Attorney General’s method. Last checked ${longDate(STATES_CHECKED)}.`;
}

/* ================= Figures and sources ================= */
function figures() {
  const f = FIGURES[set.year], k = capsFor(set.year), r = currentRates(), m = rateMonth();
  q('#figbtn').innerHTML = `${set.year} figures <span>IRS rate ${pct(r.r7520)}</span>`;
  q('#foot').textContent = `Educational illustration · Not tax or investment advice · ${new Date().getFullYear()}`;
  q('#figures').innerHTML = `<div class="dlg-head"><h2 id="fig-h">Figures and sources</h2><button class="btn plain" data-act="close-fig">Close</button></div>
    <div class="segs" role="group" aria-label="Year">${years().map(y => `<button data-year="${y}" aria-pressed="${y === set.year}">${y}</button>`).join('')}</div>
    <table><tbody><tr><th scope="row">Federal exemption, per person</th><td class="n">${$(f.fedExemption)}</td></tr><tr><th scope="row">Generation-skipping exemption</th><td class="n">${$(f.gstExemption)}</td></tr><tr><th scope="row">Yearly gift limit, per person</th><td class="n">${$(f.annualExclusion)}</td></tr><tr><th scope="row">Illinois exemption</th><td class="n">${$(f.ilExemption)}</td></tr><tr><th scope="row">Yearly gift limit, to a non-citizen spouse</th><td class="n">${$(k.nonCitizenGift)}</td></tr><tr><th scope="row">Special-use valuation, largest reduction</th><td class="n">${$(k.specialUse)}</td></tr></tbody></table>
    <p class="src">${f.source}. Last checked ${longDate(f.lastVerified)}.</p>
    <h3>IRS rates for ${monthName(m)}</h3>
    <table><tbody><tr><th scope="row">Section 7520 rate (GRATs, home trusts, charitable trusts)</th><td class="n">${pct(r.r7520)}</td></tr><tr><th scope="row">Loans up to 3 years</th><td class="n">${pct(r.short, 2)}</td></tr><tr><th scope="row">Loans over 3 and up to 9 years</th><td class="n">${pct(r.mid, 2)}</td></tr><tr><th scope="row">Loans over 9 years</th><td class="n">${pct(r.long, 2)}</td></tr></tbody></table>
    <p class="src">${r.ruling}, annual compounding. The IRS sets these each month, and this guide updates with them.</p>
    <h3>Sources</h3><ul class="sources">${SOURCES.map(([a, b, u]) => `<li><b>${a}</b> <a href="${u}" target="_blank" rel="noopener">${b}</a></li>`).join('')}</ul>`;
}

/* ================= Tabs, clicks and keys ================= */
let tab = '';
const DRAW = { 'your-estate': () => { bars(); map(); }, 'walk-throughs': () => {}, more: () => {}, 'side-by-side': compare, states };
function route() {
  const [t, id, n] = location.hash.slice(1).split('/'), next = DRAW[t] ? t : 'your-estate', changed = next !== tab;
  tab = next; closeAll();
  qa('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tab));
  qa('.tabs a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (tab !== 'walk-throughs' && document.body.classList.contains('present')) document.body.classList.remove('present');
  DRAW[tab]();
  if (tab === 'walk-throughs') { const s = byId(id) || here; open(s, Math.max(0, (parseInt(n, 10) || (s === here && !id ? step + 1 : 1)) - 1)); }
  if (changed || tab === 'walk-throughs') scrollTo(0, 0);
  if (tab === 'more' && id) openBrief(id, false);
}
function refreshAll() { figures(); if (tab === 'walk-throughs') { recompute(); draw(false); words(); if (full) board(); } else DRAW[tab](); }

function setInput(i, v) {                  // one walk-through's own number
  inputs[here.id][i.k] = v; if (here.fix) here.fix(inputs[here.id]);
  for (const n of here.inputs) shown(q(`[data-in=${n.k}]`), n, inputs[here.id][n.k]);
  recompute(); draw(false); words(); if (full) board();
}
function setShared(k, v) {                 // a number every example uses
  set[k] = v; const i = SHARED.find(x => x.k === k);
  if (i) shown(q(`[data-set=${k}]`), i, v);
  if (k === 'estate') { q('[data-set=estate]').value = v; for (const id of ['portability', 'credit-shelter', 'marital-trust']) inputs[id].estate = Math.min(150e6, Math.max(10e6, v)); }
  if (tab === 'walk-throughs') { recompute(); draw(false); words(); if (full) board(); } else { bars(); if (k !== 'estate') map(); }
}
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.type === 'range') (t.closest('.range') ? t.nextElementSibling : q('#est-hint')).textContent = '';
  if (d.in) setInput(here.inputs.find(x => x.k === d.in), +t.value);
  else if (d.set) setShared(d.set, d.set === 'married' ? !!t.value : d.set === 'state' ? t.value : +t.value);
  else if (t.id === 'est-pick') { q('#est-hint').textContent = ''; setShared('estate', +t.value); map(); }
  else if (t.id === 'pick' || t.id === 'p-pick') location.hash = `#walk-throughs/${t.value}`;
});
// Typed numbers count when you press Enter or leave the box. Anything out of range moves to the nearest end and says so.
function typed(t) {
  if (t.id === 'est-in') {
    const v = readMoney(t.value), ok = v > 0, w = ok ? Math.round(Math.min(MOST, Math.max(LEAST, v))) : set.estate;
    q('#est-hint').textContent = !ok ? 'Type an amount, such as 25 million or 12,500,000.' : w !== Math.round(v) ? 'Amounts from $1 million to $1 billion work here.' : '';
    setShared('estate', w); map();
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
document.addEventListener('change', e => { if (e.target.dataset.set === 'estate') map(); });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.step) go(+d.step); else if (d.act === 'next') go(step + 1); else if (d.act === 'back') go(step - 1);
  else if (d.act === 'full') toggleFull(); else if (d.act === 'present') present();
  else if (d.state) { set.state = d.state; q('[data-set=state]').value = d.state; refreshAll(); }
  else if (d.filter) { filter = d.filter; compare(); q(`[data-filter=${filter}]`).focus(); }
  else if (d.tile) { picked = d.tile; states(); q(`[data-tile=${picked}]`).focus(); }
  else if (d.year) { set.year = +d.year; refreshAll(); q(`[data-year="${set.year}"]`).focus(); }
  else if (b.id === 'figbtn') q('#figures').showModal(); else if (d.act === 'close-fig') q('#figures').close();
});
q('#figures').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
document.addEventListener('keydown', e => {
  const t = e.target;
  if (box(t) && e.key === 'Enter') { t.blur(); return; }      // and Space goes back to moving the steps
  if (box(t) && e.key === 'Escape') { t.value = t.dataset.was; t.blur(); return; }
  if (tab !== 'walk-throughs' || anyOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  const field = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName), onButton = t.closest && t.closest('button,a');
  const k = e.key;
  if (k === 'PageDown' || (k === 'ArrowRight' && !field) || (k === ' ' && !field && !onButton)) { e.preventDefault(); go(step + 1); }
  else if (k === 'PageUp' || (k === 'ArrowLeft' && !field)) { e.preventDefault(); go(step - 1); }
  else if ((k === 'f' || k === 'F') && !field) toggleFull();
  else if ((k === 'p' || k === 'P') && !field) present();
  else if (k === 'Escape') { if (full) toggleFull(false); else if (document.body.classList.contains('present')) present(false); }
});
addEventListener('hashchange', route);
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { measure(); if (tab === 'walk-throughs' && !full) { level(); draw(false); } }, 120); });
const measure = () => document.documentElement.style.setProperty('--top', q('#top').offsetHeight + 'px');
addEventListener('beforeprint', () => { if (tab === 'walk-throughs' && !full) board(); });
addEventListener('afterprint', () => { if (!full) q('#board').innerHTML = ''; });

setup(ctx); lists(); sentence(); figures(); more(); glossary(q('#panel-side-by-side .lead')); glossary(q('#panel-your-estate .map-head p')); measure(); route();
(document.fonts && document.fonts.ready || Promise.resolve()).then(() => { measure(); if (tab === 'walk-throughs' && !full) { level(); draw(false); } });
refresh().then(changed => { if (changed) { set.year = years().includes(set.year) ? set.year : defaultYear(); refreshAll(); } });
