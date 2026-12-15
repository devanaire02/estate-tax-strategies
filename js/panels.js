// The two things that open over the page: a More strategies card turned over, and the side drawer.
// Both are modal dialogs, so the page behind is out of reach and Esc closes them. Content comes from js/explain.js.
import { BRIEFS, TERMS, SHEETS, RULINGS } from './explain.js';
import { STRATEGIES, MORE } from './strategies.js';
import { LAW } from './reference.js';

const q = (s, r = document) => r.querySelector(s), qa = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const link = id => { const s = STRATEGIES.find(x => x.id === id); return s ? `<li><a href="#walk-throughs/${id}">${s.short}</a></li>` : `<li><a href="#more/${id}">${MORE.find(x => x.id === id).name}</a></li>`; };
const links = ids => `<ul class="see">${ids.map(link).join('')}</ul>`;
let ctx = () => ({});
export function setup(getContext) { ctx = getContext; }

/* ---------- terms: the first mention in a block becomes a link ---------- */
const keys = Object.keys(TERMS), pattern = new RegExp(`(?<![\\w-])(?:${keys.map(k => `(${TERMS[k].find})`).join('|')})(?![\\w-])`, 'gi');
export function glossary(el, { skip = [], max = 2, seen = new Set() } = {}) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, n => n.parentElement.closest('a,button') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  let left = max;
  for (const n of nodes) {
    const text = n.textContent, parts = []; let at = 0;
    for (const m of text.matchAll(pattern)) {
      const k = keys[m.slice(1).findIndex(Boolean)];
      if (left < 1) break; if (seen.has(k) || skip.includes(k)) continue;
      const a = document.createElement('a'); a.className = 'term'; a.href = '#'; a.dataset.term = k; a.textContent = m[0]; a.setAttribute('aria-haspopup', 'dialog');
      parts.push(text.slice(at, m.index), a); at = m.index + m[0].length; seen.add(k); left--;
    }
    if (parts.length) n.replaceWith(...parts, text.slice(at));
  }
}

// A bar's label shows only if it fits. Screen readers still get it.
function fit(root) { qa('.xb-track span', root).forEach(s => { s.classList.remove('vh'); s.classList.toggle('vh', s.parentElement.scrollWidth > s.parentElement.clientWidth + 1); }); }
addEventListener('resize', () => { if (sheet.open) fit(sheet); if (flip.open) fit(back); });

/* ================= The drawer ================= */
const sheet = q('#sheet'); let list = false, spot = 0, byPointer = false;
const ruling = i => ({ ...RULINGS[i], k: LAW[i].when, html: () => `<p class="sh-lead">${LAW[i].what}</p><h3>What happened</h3>${RULINGS[i].happened.map(p => `<p>${p}</p>`).join('')}<h3>Why it matters</h3><ul class="xl">${RULINGS[i].means.map(p => `<li>${p}</li>`).join('')}</ul>` });
function fillSheet(kind, id) {
  const c = ctx(), s = kind === 'ruling' ? ruling(id) : kind === 'term' ? { k: 'In plain English', ...TERMS[id] } : SHEETS[id], big = s.big && s.big(c);
  sheet.innerHTML = `<div class="sh-top"><div><span>${s.k}</span><h2 id="sh-h">${s.t}</h2></div>${big ? `<div class="sh-big"><b>${big[0]}</b><span>${big[1]}</span></div>` : ''}<button class="btn x" data-close="sheet">Close</button></div>
    <div class="sh-body" tabindex="-1" autofocus>${s.html(c)}<h3>See it in</h3>${links(s.see)}${s.src ? `<p class="src">Source: <a href="${s.src[1]}" target="_blank" rel="noopener">${s.src[0]}</a></p>` : ''}</div>
    ${list ? `<div class="sh-nav"><button class="btn" data-turn="-1"${spot === 0 ? ' disabled' : ''}>Back</button><button class="btn" data-turn="1"${spot === RULINGS.length - 1 ? ' disabled' : ''}>Next</button><span>${spot + 1} of ${RULINGS.length}</span></div>` : ''}`;
  const seen = new Set(), skip = kind === 'term' ? [id] : [];
  qa('.sh-body > p:not(.src), .xl li, .xs li', sheet).forEach(p => glossary(p, { seen, skip }));
}
export function openSheet(kind, id) {
  list = kind === 'ruling'; spot = list ? +id : 0; fillSheet(kind, list ? spot : id);
  if (!sheet.open) { sheet.showModal(); sheet.getBoundingClientRect(); }
  fit(sheet);
  sheet.classList.add('in'); q('.sh-body', sheet).focus({ preventScroll: true });
}
function turnSheet(d) { if (!list || !RULINGS[spot + d]) return; spot += d; fillSheet('ruling', spot); q('.sh-body', sheet).focus({ preventScroll: true }); }
function closeSheet(now) {
  if (!sheet.open) return; sheet.classList.remove('in');
  if (now || still.matches) sheet.close(); else setTimeout(() => { if (sheet.open && !sheet.classList.contains('in')) sheet.close(); }, 480);
}
// After a click, don't leave the keyboard parked on the word that was clicked: Space should still move the steps.
sheet.addEventListener('close', () => { sheet.classList.remove('in'); const a = document.activeElement; if (byPointer && a && a.matches('[data-term],[data-sheet],[data-law]')) a.blur(); });

/* ================= The card that turns over ================= */
const flip = q('#flip'), face = q('#flip-front'), back = q('#flip-back');
let at = -1, moving = false;
const cardOf = i => q(`[data-card="${MORE[i].id}"]`);
function fillBack(i) {
  const m = MORE[i], b = BRIEFS[m.id](ctx()), [att, cpa, team] = b.who, before = MORE[i - 1], after = MORE[i + 1];
  back.innerHTML = `<header class="fb-top"><div><span>${m.use}</span><h2 id="fb-h">${m.name}</h2></div><div class="fb-big"><b>${b.big[0]}</b><span>${b.big[1]}</span></div><button class="btn x" data-close="flip">Close</button></header>
    <div class="fb-body" tabindex="-1" autofocus>
      <div class="fb-main"><div><p class="fb-plain">${b.plain}</p><h3>How it works</h3><ol class="xs">${b.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>
      <section class="fb-ex"><h3>${b.ex.h}</h3>${b.ex.html}${b.ex.take ? `<p class="take">${b.ex.take}</p>` : ''}<p class="src">${b.ex.note}</p></section></div>
      <div class="fb-low"><section class="fb-ask"><h3>Questions clients ask</h3><dl>${b.asks.map(([x, y]) => `<div><dt>${x}</dt><dd>${y}</dd></div>`).join('')}</dl></section>
      <section><h3>What can go wrong</h3><ul class="xl warn">${b.wrong.map(w => `<li>${w}</li>`).join('')}</ul></section>
      <section><h3>Who does what</h3><dl class="who"><dt>Estate attorney</dt><dd>${att}</dd><dt>CPA</dt><dd>${cpa}</dd><dt>Your advisor team</dt><dd>${team}</dd></dl></section></div>
      <div class="fb-foot"><div><span>Related</span>${links(b.see)}</div><p class="src">${b.law}</p></div>
      <p class="src fb-print">A.A.I. Research Intelligence. Educational illustration · Not tax or investment advice · ${new Date().getFullYear()}</p>
    </div>
    <div class="fb-nav"><button class="btn" data-go="-1"${before ? '' : ' disabled'}>Back${before ? `: ${before.name}` : ''}</button><button class="btn" data-go="1"${after ? '' : ' disabled'}>Next${after ? `: ${after.name}` : ''}</button></div>`;
  const seen = new Set(); qa('.fb-plain,.fb-main li,.fb-ask dd', back).forEach(p => glossary(p, { seen }));
}
const mark = i => qa('[data-card]').forEach((c, j) => c.classList.toggle('turned', j === i));
const address = i => history.replaceState(null, '', i < 0 ? '#more' : `#more/${MORE[i].id}`);
// The small card turns edge-on halfway to the middle; the large one takes over from the same spot and height.
function frames(card) {
  const a = card.getBoundingClientRect(), b = back.getBoundingClientRect(), front = card.cloneNode(true);
  front.removeAttribute('data-card'); front.classList.remove('turned'); qa('button', front).forEach(x => { x.tabIndex = -1; });
  front.style.gridTemplateRows = [...card.children].map(c => c.getBoundingClientRect().height + 'px').join(' ');
  face.replaceChildren(front); Object.assign(face.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = b.left + b.width / 2, by = b.top + b.height / 2, mx = (ax + bx) / 2, my = (ay + by) / 2, h = (a.height + b.height) / 2;
  const f = (x, y, r, s) => ({ transform: `translate(${x}px,${y}px) perspective(3200px) rotateY(${r}deg) scale(${s})` });
  return { front: [f(0, 0, 0, 1), f(mx - ax, my - ay, 90, h / a.height)], back: [f(mx - bx, my - by, -90, h / b.height), f(0, 0, 0, 1)] };
}
const OUT = { duration: 330, easing: 'cubic-bezier(.5,0,.85,.55)', fill: 'both' }, IN = { duration: 460, easing: 'cubic-bezier(.12,.5,.25,1)', fill: 'both' };
async function run(el, keyframes, opt) { el.style.visibility = 'visible'; const a = el.animate(keyframes, opt); try { await a.finished; } catch (e) { /* closed midway */ } return a; }
const rest = () => { if (flip.open) q('.fb-body', back).focus({ preventScroll: true }); };
export async function openBrief(id, animate = true) {
  const i = MORE.findIndex(m => m.id === id); if (i < 0 || moving) return;
  const card = cardOf(i); at = i; fillBack(i);
  if (!flip.open) { card.scrollIntoView({ block: 'nearest' }); flip.showModal(); flip.getBoundingClientRect(); }
  fit(back); flip.classList.add('in'); document.body.classList.add('turned-over'); address(i);
  if (animate && !still.matches) {
    moving = true; back.style.visibility = 'hidden'; const k = frames(card); mark(i);
    const a = await run(face, k.front, OUT); face.style.visibility = 'hidden';
    const b = flip.open && await run(back, k.back, IN); a.cancel(); if (b) b.cancel(); moving = false;
  } else mark(i);
  face.style.visibility = 'hidden'; back.style.visibility = ''; rest();
}
async function nextBrief(d) {
  const i = at + d; if (moving || !MORE[i]) return;
  const swap = () => { at = i; fillBack(i); fit(back); mark(i); cardOf(i).scrollIntoView({ block: 'nearest' }); address(i); };
  if (still.matches) swap(); else {
    moving = true; const r = v => ({ transform: `perspective(3200px) rotateY(${v}deg)` });
    const a = await run(back, [r(0), r(-90 * d)], { ...OUT, duration: 260 }); if (flip.open) swap();
    const b = await run(back, [r(90 * d), r(0)], { ...IN, duration: 400 }); a.cancel(); b.cancel(); moving = false;
  }
  rest();
}
function tidy() {                          // put everything back, however it closed
  if (at < 0) return; const card = cardOf(at); at = -1;
  flip.classList.remove('in'); document.body.classList.remove('turned-over'); mark(-1);
  face.style.visibility = 'hidden'; face.replaceChildren(); back.style.visibility = '';
  if (location.hash.startsWith('#more/')) address(-1);
  q('button', card).focus({ preventScroll: true });
}
async function closeBrief(now) {
  if (!flip.open || (moving && !now)) return; flip.classList.remove('in');
  if (!now && !still.matches) {
    moving = true; const k = frames(cardOf(at)); face.style.visibility = 'hidden';
    const b = await run(back, k.back.slice().reverse(), OUT); back.style.visibility = 'hidden';
    const a = await run(face, k.front.slice().reverse(), IN); moving = false; flip.close(); tidy(); a.cancel(); b.cancel();
  } else { flip.close(); tidy(); }
}
flip.addEventListener('close', () => { if (!flip.open) tidy(); });

/* ---------- opening, closing and keys ---------- */
export const anyOpen = () => !!q('dialog[open]');
export function closeAll() { closeSheet(true); closeBrief(true); }
for (const [d, shut] of [[sheet, closeSheet], [flip, closeBrief]]) {
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  d.addEventListener('click', e => { if (e.target === d) shut(); });      // a click beside it
}
document.addEventListener('pointerdown', () => { byPointer = true; }, true);
document.addEventListener('keydown', () => { byPointer = false; }, true);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-term],[data-sheet],[data-law],[data-brief],[data-close],[data-turn],[data-go],dialog a[href^="#"]'); if (!t) return; const d = t.dataset;
  if (d.term) { e.preventDefault(); openSheet('term', d.term); } else if (d.sheet) openSheet('sheet', d.sheet); else if (d.law) openSheet('ruling', d.law);
  else if (d.brief) openBrief(d.brief); else if (d.close === 'sheet') closeSheet(); else if (d.close) closeBrief();
  else if (d.turn) turnSheet(+d.turn); else if (d.go) nextBrief(+d.go); else closeAll();       // a link to another part of the site
});
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key, dir = k === 'ArrowRight' || k === 'PageDown' ? 1 : k === 'ArrowLeft' || k === 'PageUp' ? -1 : 0; if (!dir) return;
  if (sheet.open) { if (list) { e.preventDefault(); turnSheet(dir); } return; }
  if (!flip.open) return; e.preventDefault();
  // A presentation clicker sends Page Down: read to the bottom first, then go to the next card.
  const b = q('.fb-body', back), room = dir > 0 ? b.scrollHeight - b.clientHeight - b.scrollTop : b.scrollTop;
  if (k.startsWith('Page') && room > 4) b.scrollBy({ top: dir * b.clientHeight * .85, behavior: still.matches ? 'auto' : 'smooth' }); else nextBrief(dir);
});
