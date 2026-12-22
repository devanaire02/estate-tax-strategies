// The picture: who holds what, as stacks of slabs on either side of one upright line, and what crosses it.
// It shows one step at a time. Each owner keeps the same place from the first step to the last.
import { S } from './format.js';
import { slab, shadow, mirror, trace, spot, room, edges, fit, calm, clamp, mix, ease, out, arc, LOOK } from './slabs.js';

const INK = '#151515', SOFT = '#47433c', GOLD = '#80591a', COPPER = '#9f4a14';
const NICE = [1, 2, 5].flatMap(k => [4, 5, 6, 7, 8].map(p => k * 10 ** p)).sort((a, b) => a - b);
const tot = p => p.length ? p[p.length - 1].u1 : 0, sum = a => a.reduce((x, y) => x + y, 0);
const moving = s => (s.flow || []).filter(f => !f.dash && !f.tick && !f.fresh), ties = s => (s.flow || []).filter(f => f.dash || f.fresh);

/* ================= Counting ================= */
/* segments as drawn: a tax is its federal part and its state part */
const segs = list => (list || []).map((q, g) => [...q, g]).filter(q => q[0] > 0).flatMap(q => { const [v, tone, label, st] = q, g = q[q.length - 1], own = typeof st === 'number' && q.length > 4 ? st : 0; return tone === 'tax' ? [{ v: v - own, tone: 'fed', label, g }, { v: own, tone: 'st', label, g }].filter(x => x.v > 0) : [{ v, tone, label, g }]; });
/* cut into slabs of one unit each, from the floor up */
function cut(list, unit) { const o = []; let at = 0, solid = false; for (const s of segs(list)) { const end = at + s.v / unit, hollow = LOOK[s.tone][1], lift = s.tone === 'skip' && solid ? 1 : 0; let a = at; while (end - a > 1e-6) { const b = Math.min(end, Math.floor(a + 1e-6) + 1); o.push({ u0: a, u1: b, tone: s.tone, g: s.g, lift, label: s.label }); a = b; } at = end; if (!hollow) solid = true; } return o; }
/* the slabs between two heights */
const part = (p, lo, hi) => p.filter(q => q.u1 > lo + 1e-6 && q.u0 < hi - 1e-6).map(q => ({ ...q, u0: Math.max(q.u0, lo), u1: Math.min(q.u1, hi), top: q.u1 <= hi + 1e-6, low: q.u0 >= lo - 1e-6 }));
const grid = (lo, hi, tone) => { const o = []; let a = lo; while (hi - a > 1e-6) { const b = Math.min(hi, Math.floor(a + 1e-6) + 1); o.push({ u0: a, u1: b, tone, lift: 0, top: true, low: true }); a = b; } return o; };
/* share a list out into n pieces, splitting the ones that go furthest. up: the order runs from the floor up */
function even(list, n, up) { const o = [], m = list.length; list.forEach((q, i) => { const k = Math.floor((i + 1) * n / m) - Math.floor(i * n / m), h = (q.u1 - q.u0) / k; for (let j = 0; j < k; j++) { const s = up ? j : k - 1 - j; o.push({ ...q, u0: q.u0 + s * h, u1: q.u0 + (s + 1) * h, top: s === k - 1 && q.top, low: s === 0 && q.low }); } }); return o; }

/* how the slabs get from one step to the next: which stay, which cross, which arrive and which go */
function plan(A, B, step, side, unit, zoom) {
  const ids = Object.keys(B), noted = p => p.length && p[0].tone === 'note', TA = {}, TB = {}, go = [], risk = step.risk;
  for (const o of ids) { const a = noted(A[o]), b = noted(B[o]); TA[o] = a && !b ? 0 : tot(A[o]); TB[o] = b && !a ? 0 : tot(B[o]); }
  let fl = moving(step).map(f => ({ ...f, src: f.from, n: f.v != null ? f.v / unit : Math.max(0, TB[f.to] - TA[f.to]) })).filter(f => f.n > .002);
  if (risk) fl = fl.filter(f => { if (f.tone === 'back' && TA[f.from] < .02) { const alt = ids.find(o => o !== f.to && TA[o] - TB[o] >= .5 * f.n && !fl.some(g => g.from === o)); if (alt) { f.src = alt; return true; } } return TA[f.to] < .5 * TB[f.to]; });
  const inn = {}, gone = {}; for (const o of ids) { inn[o] = sum(fl.filter(f => f.to === o).map(f => f.n)); gone[o] = sum(fl.filter(f => f.src === o).map(f => f.n)); }
  const stay = {}, from = new Map(), to = new Map(), leave = [], come = [];
  for (const o of ids) {
    const a = noted(A[o]) && !noted(B[o]) ? [] : A[o], b = noted(B[o]) && !noted(A[o]) ? [] : B[o], s = stay[o] = Math.min(TA[o], Math.max(0, TB[o] - inn[o])), M = s + gone[o];
    /* what stays, cut wherever either step has a cut */
    const pa = part(a, 0, s), pb = part(b, 0, s), cuts = [...new Set([0, ...pa.map(q => q.u1), ...pb.map(q => q.u1)].map(v => +v.toFixed(6)))].sort((x, y) => x - y);
    for (let i = 1; i < cuts.length; i++) { const u0 = cuts[i - 1], u1 = cuts[i], mid = (u0 + u1) / 2, x = pa.find(q => q.u0 <= mid && q.u1 >= mid), y = pb.find(q => q.u0 <= mid && q.u1 >= mid); if (!x || !y) continue; const near = (v, w) => Math.abs(v - w) < 1e-5; go.push({ k: 'stay', a: { ...x, o, u0, u1, top: near(x.u1, u1) && x.top, low: near(x.u0, u0) && x.low }, b: { ...y, o, u0, u1, top: near(y.u1, u1) && y.top, low: near(y.u0, u0) && y.low } }); }
    /* what moves away, from the top down. Anything the stack earned first grows on top of it */
    const tone = a.length ? a[a.length - 1].tone : side[o] === 'L' ? 'own' : 'heir'; let c = M;
    for (const f of fl.filter(f => f.src === o)) { const lo = c - f.n; from.set(f, [...part(a, lo, Math.min(c, TA[o])), ...(c > TA[o] ? grid(Math.max(lo, TA[o]), c, f.tone === 'charity' ? 'charity' : tone).map(q => ({ ...q, born: 1 })) : [])].map(q => ({ ...q, o })).reverse()); c = lo; }
    if (TA[o] > M + 1e-6) leave.push(...part(a, M, TA[o]).map(q => ({ ...q, o })).reverse());
    c = TB[o] - inn[o]; if (c > s + 1e-6) come.push(...part(b, s, c).map(q => ({ ...q, o })));
    for (const f of fl.filter(f => f.to === o)) { to.set(f, part(b, c, c + f.n).map(q => ({ ...q, o }))); c += f.n; }
    if (a !== A[o]) A[o].forEach(q => go.push({ k: 'leave', a: { ...q, o, top: true, low: true } })); if (b !== B[o]) B[o].forEach((q, i) => go.push({ k: 'come', b: { ...q, o, top: true, low: true }, i, late: 1 }));
  }
  const pair = (a, b, f) => { const n = Math.max(a.length, b.length); if (!a.length || !b.length) return; const x = even(a, n, false), y = even(b, n, true); x.forEach((q, i) => go.push({ k: 'fly', a: q, b: y[i], i, n, f })); };
  for (const f of fl) pair(from.get(f), to.get(f), f);
  /* when one stack loses what another gains, the same slabs make the trip */
  const size = l => sum(l.map(q => q.u1 - q.u0)), L = size(leave), C = size(come);
  if (L > .02 && C > .02 && Math.abs(L - C) < .04 * Math.max(L, C)) pair(leave, come, {}); else { leave.forEach(q => go.push({ k: 'leave', a: q })); come.forEach((q, i) => go.push({ k: 'come', b: q, i })); }

  /* when each one moves, in milliseconds */
  const fly = go.filter(q => q.k === 'fly'), born = fly.some(q => q.a.born), F = zoom || born ? 480 : go.some(q => q.k === 'leave') ? 180 : 40, gap = Math.min(95, 780 / Math.max(1, fly.length - 1)); let end = zoom ? 640 : 0;
  fly.forEach((q, j) => { const c = q.f.comb, turn = c > 1 && c < 7 ? Math.floor(q.i * c / q.n) * 170 : 0; q.t0 = F + j * gap + turn; q.t1 = q.t0 + 900; end = Math.max(end, q.t1); });
  if (go.some(q => q.k === 'stay' && q.a.tone !== q.b.tone)) end = Math.max(end, 620);
  const came = go.filter(q => q.k === 'come'), each = Math.min(55, 560 / Math.max(1, came.length)), base = end; came.forEach((q, j) => { q.t0 = q.late ? Math.max(120, base - 260) + q.i * each : (zoom ? 300 : 120) + j * each; q.t1 = q.t0 + 440; end = Math.max(end, q.t1); });
  if (go.some(q => q.k === 'leave')) end = Math.max(end, 380);
  (step.flow || []).filter(f => f.tick).forEach(f => { const n = Math.min(4, f.tick); for (let j = 0; j < n; j++) { go.push({ k: 'chip', from: f.from, to: f.to, t0: 120 + j * 230, t1: 1080 + j * 230 }); end = Math.max(end, 1080 + j * 230); } });
  return { go, end: end + 40 };
}
/* before the first step: the same slabs, still where they came from */
function before(B, step, side, unit) {
  const A = {}; for (const o of Object.keys(B)) { const fl = moving(step).filter(f => f.v > 0), i = sum(fl.filter(f => f.to === o).map(f => f.v / unit)), w = sum(fl.filter(f => f.from === o).map(f => f.v / unit)), keep = B[o].length && B[o][0].tone === 'note' ? [] : part(B[o], 0, Math.max(0, tot(B[o]) - i)), t = tot(keep); A[o] = [...keep, ...grid(t, t + w, side[o] === 'L' ? 'own' : 'heir')]; }
  return A;
}

/* ================= Type ================= */
const pen = document.createElement('canvas').getContext('2d'), FACE = { sans: 'Archivo, system-ui, sans-serif', serif: 'Newsreader, Georgia, serif' };
const wide = (t, s, f = 'sans', w = 400) => { pen.font = `${w} ${s}px ${FACE[f]}`; return pen.measureText(t).width; };
function wrap(text, max, s, w = 400) { const fill = m => text.split(' ').reduce((l, x) => { const n = l[l.length - 1], j = n ? n + ' ' + x : x; if (n && wide(j, s, 'sans', w) > m) l.push(x); else l[l.length - 1] = j; return l; }, ['']); const l = fill(max); if (l.length < 2) return l; let m = max; while (m > 20 && fill(m - 4).length === l.length) m -= 4; return fill(m); }
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const say = (x, y, t, s, { f = 'sans', w = f === 'serif' ? 300 : 400, a = 'start', c = INK, k = '' } = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${FACE[f].replace(/"/g, '')}" font-size="${s.toFixed(2)}" font-weight="${w}" text-anchor="${a}" fill="${c}"${k ? ` class="${k}"` : ''}>${esc(t)}</text>`;
const line = (d, c = INK, w = 1.5, k = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${k ? ` class="${k}" pathLength="1"` : ''}/>`;
const tint = t => /^(heir|heirgrow|skip)$/.test(t) ? GOLD : t === 'fed' ? COPPER : INK;

/* ================= The stage ================= */
export class Stage {
  /* size: { W, H, r } draws at a set size, for Full view and paper. Otherwise it fills its box */
  constructor(box, size) { this.box = box; this.size = size; box.innerHTML = '<canvas aria-hidden="true"></canvas><svg class="ink" aria-hidden="true"><g class="names"></g><g class="notes"></g></svg>'; [this.canvas, this.svg] = box.children; this.names = this.svg.querySelector('.names'); this.notes = this.svg.querySelector('.notes'); }

  /* owners, steps and the names of the two sides. marks: a level drawn across one owner's stack */
  set({ owners, steps, regions, marks, place, pace = 1 }) {
    this.owners = [...owners.filter(o => o.side === 'L'), ...owners.filter(o => o.side === 'R')]; Object.assign(this, { steps, regions, marks, place, pace });
    this.side = Object.fromEntries(owners.map(o => [o.id, o.side])); this.order = Object.fromEntries(this.owners.map((o, i) => [o.id, i]));
    const high = s => Math.max(1, ...this.owners.map(o => sum((s.fill[o.id] || []).map(q => Math.max(0, q[0]))) + sum(moving(s).filter(f => f.from === o.id && !f.comb && f.v > 0).map(f => f.v))), ...Object.values(marks || {}));
    /* the size of a slab stays the same from step to step until amounts grow a lot; then the view pulls back once */
    const tops = steps.map(high); this.max = []; let start = 0, m = tops[0]; tops.forEach((v, i) => { if (v > m * 1.7) { for (let k = start; k < i; k++) this.max[k] = m; start = i; m = v; } else m = Math.max(m, v); }); for (let k = start; k < tops.length; k++) this.max[k] = m;
    this.unit = NICE.find(u => this.max[0] / u <= 18 && Math.max(...tops) / u <= 46) || NICE[NICE.length - 1];
    this.state = steps.map(s => Object.fromEntries(this.owners.map(o => [o.id, cut(s.fill[o.id], this.unit)])));
    this.measure(); return this;
  }
  measure() {
    const z = this.size, W = this.W = z ? z.W : this.box.clientWidth, H = this.H = z ? z.H : this.box.clientHeight, r = this.r = z ? z.r : parseFloat(getComputedStyle(this.box).fontSize), n = this.owners.length, s = W / n, small = this.small = !!(z && z.small), brief = this.brief = !z && H < 25 * r;
    const share = this.marks ? .3 : small ? .37 : n < 3 ? .34 : n === 3 ? .43 : .42, most = (n < 3 ? 15.5 : n === 3 ? 13.5 : 11.5) * r; this.w = Math.min(s * share, most); this.d = [this.w * .2, -this.w * .092];
    /* an owner whose stack has words beside it gets a wider place, and the stack stands a little left in it */
    const told = this.owners.map(o => this.steps.some(q => { const l = (q.fill[o.id] || []).filter(x => x[0] > 0); return l.length > 1 || (l.length && l[0][2]); })), ask = told.map(t => t ? 1 + (n < 3 ? 0 : n === 3 ? .2 : .26) : 1), one = W / sum(ask), body = this.w + this.d[0], sign = this.marks ? 1.6 * r + Math.max(wide('exemption', r), ...Object.values(this.marks).map(v => wide(S(v), 1.7 * r, 'serif', 300))) : 0; this.cx = {}; this.wall = null; this.slots = {}; let at = 0;
    this.owners.forEach((o, i) => { const sw = ask[i] * one, words = told[i] ? 8.4 * r : 0, left = at + Math.max(.07 * sw, sign, (sw - body - words) / 2 + (words ? sign / 2 : .1 * this.w)); if (this.regions && o.side === 'R' && this.wall == null) this.wall = at; this.cx[o.id] = left + this.w / 2; this.slots[o.id] = [at, sw]; at += sw; }); this.deep = 1.25 * r;
    const rows = small ? Math.max(...this.owners.map(o => wrap(o.name, 2 * Math.min(this.cx[o.id] - this.slots[o.id][0], this.slots[o.id][0] + this.slots[o.id][1] - this.cx[o.id]) - .3 * r, r, 600).length)) : 1; this.floor = H - (small ? 2.9 + 1.15 * rows : brief ? 5.2 : 6.9) * r;
    const over = this.steps.some(q => ties(q).some(f => Math.abs(this.order[f.from] - this.order[f.to]) > 1)); this.top = (this.regions ? 2.7 : this.marks ? 2.2 : .6) * r + (over ? 3.4 * r : 0); this.cap = this.floor - this.top + this.d[1] - .75 * r;
    this.per = this.max.map(m => this.cap / (m / this.unit)); const big = Math.max(...this.per); this.wk = this.per.map(p => .84 + .16 * Math.sqrt(p / big));
    if (this.place) { this.place(this); this.per = this.max.map(m => this.cap / (m / this.unit)); }      // a picture with its own layout, such as the opening
    this.signs = this.regions && this.wall && 1.6 * r + wide(this.regions[0], 1.08 * r, 'sans', 500) > this.wall ? ['Inside', 'Outside'] : this.regions;      // the short names where one side is narrow
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  /* ---------- the slabs ---------- */
  draw(i, t = null, P = null, from = i) {
    const { W, H, floor, deep, wall, side, r } = this, c = fit(this.canvas, W, H, this.size ? 3 : 2), z = P && this.per[from] !== this.per[i] ? ease(clamp(t / 620)) : 1, all = P ? ease(clamp(t / P.end)) : 1;
    const per = mix(this.per[from] ?? this.per[i], this.per[i], z), wk = mix(this.wk[from] ?? this.wk[i], this.wk[i], z), w = this.w * wk, d = this.d.map(v => v * wk), X = o => this.cx[o] - w / 2, Lf = .7 * r;
    room(c, W, H, floor, deep, wall);
    const B = this.state[i], A = P ? P.A : B, has = p => p.length ? 1 : 0;
    for (const o of this.owners) { const id = o.id, a = has(A[id]), b = has(B[id]), k = mix(a, b, all); if (k < .99 && this.regions) spot(c, X(id), floor, w, d, o.side === 'R', 1 - k); const thin = p => p.length && LOOK[p[0].tone][1] ? .22 : p.length && tot(p) < .5 ? .6 : 1; if (k > .01) shadow(c, X(id), floor, w, d[0], k * mix(thin(a ? A[id] : B[id]), thin(b ? B[id] : A[id]), all)); }
    const ghosts = (s, st, k, p) => { for (const [o, lo, hi] of this.left(s, st)) trace(c, X(o), floor, w, p, lo, hi, d, k); };
    if (P) { if (from !== i && from >= 0) ghosts(this.steps[from], from, 1 - clamp(t / 260), per); ghosts(this.steps[i], i, clamp((t - P.end * .55) / (P.end * .45)), per); } else ghosts(this.steps[i], i, 1, per);
    const list = P ? P.go.map(q => this.where(q, t, per, w, X, Lf)).filter(Boolean) : Object.entries(B).flatMap(([o, p]) => p.map((q, j) => ({ x: X(o), y: floor - q.u1 * per - q.lift * Lf, h: (q.u1 - q.u0) * per, a: q, tone: q.tone, edge: 1, foot: 1, cap: j === p.length - 1 ? 1 : 0, alpha: 1, ground: q.u0 < .01 })));
    for (const q of list) if (q.ground) mirror(c, q.x, floor, w, Math.min(deep, 1.5 * r), q.tone, q.alpha);
    for (const q of list) if (q.air) shadow(c, q.x, floor, w, d[0], .3 * clamp(1 - (floor - q.y) / this.cap * 1.1) * q.alpha);
    /* the line stands behind whatever is crossing it */
    edges(c, W, floor, deep, wall, { thick: Math.max(2.4, .2 * r) });
    list.sort((p, q) => (q.y + q.h) - (p.y + p.h));
    for (const q of list) {
      const h = Math.max(q.h, q.thin ? q.h : 2.6), y = q.y + q.h - h, cell = [y - (q.up || 0) * per, y + h + (q.dn || 0) * per], o = { d, edge: q.edge, foot: q.foot, cap: q.cap, cell }; if (!P) { const u = q.a; cell[0] = y - (Math.ceil(u.u1 - 1e-6) - u.u1) * per; cell[1] = y + h + (u.u0 - Math.floor(u.u0 + 1e-6)) * per; }
      if (q.to && q.to !== q.tone) {
        if (q.cross) { const left = q.cross > 0 ? q.tone : q.to, right = q.cross > 0 ? q.to : q.tone; for (const [tone, x, ww] of [[left, -50, wall + 50], [right, wall, W - wall + 50]]) { c.save(); c.beginPath(); c.rect(x, -200, ww, H + 400); c.clip(); slab(c, q.x, y, w, h, tone, { ...o, alpha: q.alpha }); c.restore(); } }
        else { const g = LOOK[q.tone][1] || LOOK[q.to][1]; slab(c, q.x, y, w, h, q.tone, { ...o, alpha: q.alpha * (g ? 1 - q.p : q.p < 1 ? 1 : 0) }); slab(c, q.x, y, w, h, q.to, { ...o, alpha: q.alpha * q.p }); }
      } else slab(c, q.x, y, w, h, q.tone, { ...o, alpha: q.alpha });
    }
    if (this.marks) for (const [o, v] of Object.entries(this.marks)) { const y = floor - v / this.unit * per, x = X(o); c.save(); c.globalAlpha = P ? clamp((t - P.end * .6) / 300) : 1; c.strokeStyle = INK; c.lineWidth = 1.6; c.setLineDash([.42 * r, .3 * r]); c.beginPath(); c.moveTo(x - 1.1 * r, y); c.lineTo(x + w, y); c.lineTo(x + w + d[0], y + d[1]); c.stroke(); c.restore(); }
  }
  /* what each step leaves an outline of: [owner, from, to], in slabs */
  left(s, i) {
    const A = i > 0 ? this.state[i - 1] : null, B = this.state[i], same = id => A && Math.abs(tot(A[id]) - tot(B[id])) < .01, o = i > 0 && !s.risk && this.max[i] === this.max[i - 1] ? this.left(this.steps[i - 1], i - 1).filter(q => same(q[0]) && !moving(s).some(f => f.from === q[0] || f.to === q[0])) : []; for (const { id } of this.owners) { const f = moving(s).filter(f => f.from === id && f.v > 0); if (!f.length) continue; const now = tot(B[id]), out = f.some(x => x.comb) ? (A ? tot(A[id]) : 0) : now + sum(f.map(x => x.v / this.unit)); if (out > now + .05) o.push([id, now, out]); } return o;
  }
  where(q, t, per, w, X, Lf) {
    const f = this.floor, { a, b } = q, Y = u => f - u.u1 * per - u.lift * Lf, H = u => (u.u1 - u.u0) * per, up = u => Math.ceil(u.u1 - 1e-6) - u.u1, dn = u => u.u0 - Math.floor(u.u0 + 1e-6), on = v => v ? 1 : 0;
    if (q.k === 'stay') { const p = ease(clamp((t - 80) / 520)); return { x: X(a.o), y: mix(Y(a), Y(b), p), h: H(a), tone: a.tone, to: b.tone, p, edge: mix(on(a.top), on(b.top), p), foot: mix(on(a.low), on(b.low), p), cap: mix(on(a.cap), on(b.cap), p), alpha: 1, up: up(a), dn: dn(a), ground: a.u0 < .01 }; }
    if (q.k === 'leave') { const p = clamp(t / 340); return p >= 1 ? null : { x: X(a.o), y: Y(a) - out(p) * 14, h: H(a), tone: a.tone, edge: on(a.top), foot: on(a.low), cap: on(a.cap), alpha: 1 - p, up: up(a), dn: dn(a) }; }
    if (q.k === 'come') { const p = clamp((t - q.t0) / (q.t1 - q.t0)); return p <= 0 ? null : { x: X(b.o), y: Y(b) - (1 - out(p)) * Math.min(34, this.r * 1.7), h: H(b), tone: b.tone, edge: on(b.top), foot: on(b.low), cap: on(b.cap), alpha: Math.min(1, p * 1.7), up: up(b), dn: dn(b), ground: b.u0 < .01 }; }
    if (q.k === 'chip') { const p = clamp((t - q.t0) / (q.t1 - q.t0)); if (p <= 0 || p >= 1) return null; const top = o => f - Math.max(...[tot(this.state[this.now][o]), .02]) * per - .7 * this.r, y0 = top(q.from), y1 = top(q.to), [x, y] = arc(X(q.from), y0, X(q.to), y1, Math.max(8, Math.min(y0, y1) - 2.4 * this.r), ease(p)), R = this.side[q.from] === 'R'; return { x, y, h: Math.max(4, .12 * per), thin: 1, tone: R ? 'heir' : 'own', to: R ? 'own' : 'heir', cross: this.side[q.from] === this.side[q.to] ? 0 : R ? -1 : 1, p, edge: 1, foot: 1, cap: 1, alpha: Math.min(1, 6 * Math.min(p, 1 - p)), air: 1 }; }
    /* across: lift, travel, settle */
    const wait = t < q.t0, p = clamp((t - q.t0) / (q.t1 - q.t0)), e = ease(p), L = this.side[a.o], R = this.side[b.o], tax = /^(fed|st)$/.test(a.tone), tone = tax ? 'own' : a.tone, x0 = X(a.o), x1 = X(b.o), ya = Y(a), yb = Y(b), i0 = this.order[a.o], i1 = this.order[b.o];
    if (wait && a.born) { const g = clamp((t - 80 - (a.u0 % 12) * 18) / 260); return g <= 0 ? null : { x: x0, y: ya - (1 - out(g)) * 12, h: H(a), tone, edge: on(a.top), foot: on(a.low), cap: 1, alpha: g, up: up(a), dn: dn(a) }; }
    if (wait) return { x: x0, y: ya, h: H(a), tone: a.tone, to: tone, p: tax ? clamp(t / 240) : 0, edge: on(a.top), foot: on(a.low), cap: on(a.cap), alpha: 1, up: up(a), dn: dn(a), ground: a.u0 < .01 };
    const between = this.owners.filter(o => (this.order[o.id] - i0) * (this.order[o.id] - i1) < 0).map(o => f - Math.max(tot(this.state[this.now][o.id]), tot(this.was[o.id] || [])) * per), high = Math.max(this.d[1] < 0 ? -this.d[1] + 4 : 4, Math.min(ya, yb, ...between) - 2.1 * this.r), [x, y] = p >= 1 ? [x1, yb] : arc(x0, ya, x1, yb, high, e);
    return { x, y, h: mix(H(a), H(b), e), tone, to: b.tone, cross: this.wall != null && L !== R && p < 1 ? (L === 'L' ? 1 : -1) : 0, p: p >= 1 ? 1 : ease(clamp((p - .3) / .4)), edge: mix(1, on(b.top), clamp(p * 4 - 3)), foot: mix(1, on(b.low), clamp(p * 4 - 3)), cap: mix(1, on(b.cap), clamp(p * 4 - 3)), alpha: 1, up: mix(up(a), up(b), e), dn: mix(dn(a), dn(b), e), air: p < 1, ground: p >= 1 && b.u0 < .01 };
  }

  /* ---------- the words ---------- */
  /* names under each place; the amount over them changes with the step */
  label(i) {
    if (this.place) { this.names.innerHTML = this.title ? this.title(this, say) : ''; return; }
    const { r, floor, deep, small } = this, s = this.steps[i];
    this.names.innerHTML = (this.regions ? say(.95 * r, 1.65 * r, this.signs[0], 1.08 * r, { w: 500, c: SOFT, k: 'rg' }) + say(this.W - .95 * r, 1.65 * r, this.signs[1], 1.08 * r, { w: 500, c: GOLD, a: 'end', k: 'rg' }) : '') + this.owners.map(o => {
      const x = this.cx[o.id], [s0, sw] = this.slots[o.id], slot = 2 * Math.min(x - s0, s0 + sw - x), y = floor + deep, list = (s.fill[o.id] || []).filter(q => q[0] > 0), v = sum(list.map(q => q[0])), gold = list.length && list.every(q => /^(heir|heirgrow|skip)$/.test(q[1])), fit = (t, z, w) => Math.min(z, z * (slot - .3 * r) / wide(t, z, 'sans', w));
      const nm = small ? wrap(o.name, slot - .3 * r, r, 600) : [o.name];
      const vz = (small ? 1.75 : 2.5) * r, vw = wide(S(v), vz, 'serif', 300) / 2 + 2;
      return (v > 0 ? say(clamp(x, vw, this.W - vw), y + (small ? 1.5 : 2.15) * r, S(v), vz, { f: 'serif', a: 'middle', c: gold ? GOLD : INK, k: 'val' }) : '') + nm.map((t, k) => say(x, y + (small ? 1.5 + 1.1 : 2.15 + 1.5) * r + k * 1.12 * r, t, small ? r : fit(t, 1.08 * r, 600), { w: 600, a: 'middle', k: 'nm' })).join('') + (small || this.brief || !o.sub ? '' : say(x, y + 5 * r, o.sub, fit(o.sub, .98 * r, 400), { a: 'middle', c: SOFT, k: 'sb' }));
    }).join('');
    this.notes.innerHTML = this.remarks(i);
  }
  remarks(i) {
    const { r, floor, small, W, wall, owners, order } = this, s = this.steps[i], per = this.per[i], w = this.w * this.wk[i], d = this.d.map(v => v * this.wk[i]), k = small ? 1.02 : 1, taken = [], o = [], X = id => this.cx[id] - w / 2, top = id => { const p = this.state[i][id], l = p[p.length - 1]; return l ? floor - l.u1 * per - l.lift * .7 * r : floor; };
    const clash = (b, extra = 0) => taken.find(q => b.l < q.r + extra && b.r > q.l - extra && b.t < q.b + extra && b.b > q.t - extra);
    if (this.regions) { taken.push({ l: 0, r: .95 * r + wide(this.signs[0], 1.08 * r, 'sans', 500), t: .5 * r, b: 2.1 * r }, { l: W - .95 * r - wide(this.signs[1], 1.08 * r, 'sans', 500), r: W, t: .5 * r, b: 2.1 * r }); }
    /* brackets: what each part of a stack is */
    owners.forEach((q, at) => {
      const list = (s.fill[q.id] || []).map((x, g) => [...x.slice(0, 3), g, x[3]]).filter(x => x[0] > 0); if (!list.length || (list.length === 1 && !list[0][2])) return;
      const x = X(q.id) + w + d[0] + .5 * r, next = owners[at + 1], lim = Math.min(wall != null && q.side === 'L' && (!next || next.side === 'R') ? wall - .35 * r : 1e9, next ? X(next.id) - .3 * r : W - .2 * r), room = lim - x - .95 * r, ls = (small ? 1 : 1) * r, as = (small ? 1.35 : 1.6) * r;
      const blocks = list.map(([v, tone, label, g, st]) => { const own = this.state[i][q.id].filter(p => p.g === g); if (!own.length) return null; const a = own[0], b = own[own.length - 1], y1 = floor - a.u0 * per - a.lift * .7 * r, y0 = floor - b.u1 * per - b.lift * .7 * r, words = label ? wrap(label, room, ls) : [], amt = list.length > 1 ? S(v) : '', tax = tone === 'tax' && st > 0 && v - st > 0 && !small ? [['Illinois', st, INK], ['Federal', v - st, COPPER]] : []; return { y0, y1, words, amt, tone: tone === 'tax' ? (st > 0 ? 'st' : 'fed') : tone, tax, h: words.length * 1.14 * ls + (amt ? as * 1.02 : 0) }; }).filter(Boolean);
      blocks.forEach(b => { b.full = b.h + b.tax.length * 1.22 * r; b.c = (b.y0 + b.y1) / 2; });
      /* the two parts of a tax are named when there's room */
      if (sum(blocks.map(b => b.full + .5 * r)) < floor - this.top) blocks.forEach(b => { b.h = b.full; }); else blocks.forEach(b => { b.tax = []; });
      const fits = () => { let low = floor + .1 * r; blocks.forEach(b => { b.y = Math.min(b.c - b.h / 2, low - b.h); low = b.y - .45 * r; }); let hi = this.regions ? 2.35 * r : this.top - 1.4 * r; for (let j = blocks.length; j--;) { const b = blocks[j]; if (b.y < hi) b.y = hi; hi = b.y + b.h + .45 * r; } }; fits();
      blocks.forEach(b => {
        const c = tint(b.tone), g = Math.min(4, (b.y1 - b.y0) * .12), m = (b.y0 + b.y1) / 2, ty = b.y + b.h / 2, bx = x + .42 * r; o.push(line(`M${x} ${b.y0 + g}H${bx}V${b.y1 - g}H${x}`, c, 1.4)); if (Math.abs(ty - m) > .7 * b.h) o.push(line(`M${bx} ${m}L${bx + .42 * r} ${ty}`, c, 1.1));
        let y = b.y, tx = bx + .52 * r, far = 0; const one = Math.min(1, ...b.words.map(t => (lim - tx) / wide(t, ls))); const put = (t, z, f, col, wgt) => { const n = wide(t, z, f, wgt || (f === 'serif' ? 300 : 400)), q = Math.min(n > lim - tx ? z * (lim - tx) / n : z, f === 'sans' && !wgt ? z * one : z); y += z * (f === 'serif' ? 1.02 : 1.14); o.push(say(tx, y - z * .24, t, q, { f, c: col, w: wgt || (f === 'serif' ? 300 : 400), k: 'br' })); far = Math.max(far, Math.min(n, lim - tx)); };
        b.words.forEach(t => put(t, ls, 'sans', INK)); if (b.amt) put(b.amt, as, 'serif', c); b.tax.forEach(([t, v, col]) => put(`${t} ${S(v)}`, .94 * r, 'sans', col, 500)); taken.push({ l: x, r: bx + .2 * r, t: b.y0, b: b.y1 }, { l: tx, r: tx + far, t: b.y - .1 * r, b: b.y + b.h });
      });
    });
    const plate = (x, y, rows, z, c, f = 'sans') => { const n = Math.max(...rows.map(t => wide(t, z, f, f === 'serif' ? 300 : 400))); return { box: { l: x - n / 2 - .5 * r, r: x + n / 2 + .5 * r, t: y, b: y + rows.length * z * 1.16 + .5 * r }, svg: `<rect x="${(x - n / 2 - .5 * r).toFixed(1)}" y="${y.toFixed(1)}" width="${(n + r).toFixed(1)}" height="${(rows.length * z * 1.16 + .5 * r).toFixed(1)}" fill="#fffdf8" stroke="rgba(110,80,20,.3)"/>` + rows.map((t, j) => say(x, y + .25 * r + (j + .84) * z * 1.16, t, z, { a: 'middle', c, f, k: 'tg' })).join('') }; };
    const bound = (b, lo, hi) => Math.max(0, lo - b.l, b.r - hi);
    /* a tie: one fine line for a promise or a right. Nothing moves, so nothing is solid */
    const list = ties(s); list.forEach((f, j) => {
      const a = owners[order[f.from]], b = owners[order[f.to]], right = order[f.to] > order[f.from], far = Math.abs(order[f.to] - order[f.from]) > 1, [l, q] = right ? [a, b] : [b, a], hl = floor - top(l.id), hq = floor - top(q.id), tall = 4.2 * r; let d1, pt;
      const on = (id, h, rt) => h < tall ? [X(id) + w * (rt ? .74 : .26) + d[0] / 2 + (list.length > 1 ? (j - .5) * w * .22 : 0), floor - h + d[1] / 2] : [X(id) + (rt ? w + d[0] : 0), floor - h * (list.length > 1 ? [.8, .42][j] ?? .6 : .66) + (rt ? d[1] : 0)];
      const P = far ? [X(l.id) + w / 2 + d[0] / 2, floor - hl + d[1] / 2] : on(l.id, hl, true), Q = far ? [X(q.id) + w / 2 + d[0] / 2, floor - hq + d[1] / 2] : on(q.id, hq, false);
      let c1, c2; if (far) { const mid = owners.slice(order[l.id] + 1, order[q.id]).map(z => top(z.id) + d[1]), hi = Math.max(2.6 * r, Math.min(P[1], Q[1], ...mid) - 2.3 * r), y = (8 * hi - P[1] - Q[1]) / 6; c1 = [P[0] + (Q[0] - P[0]) * .12, y]; c2 = [Q[0] - (Q[0] - P[0]) * .12, y]; }
      else if (hl < tall && hq >= tall) { c1 = [P[0], mix(P[1], Q[1], .8)]; c2 = [mix(P[0], Q[0], .35), Q[1]]; } else if (hq < tall && hl >= tall) { c1 = [mix(P[0], Q[0], .65), P[1]]; c2 = [Q[0], mix(Q[1], P[1], .8)]; } else { const y = Math.min(P[1], Q[1]) - 2.2 * r; c1 = [mix(P[0], Q[0], .28), y]; c2 = [mix(P[0], Q[0], .72), y]; }
      const on2 = t => { const u = 1 - t; return [0, 1].map(n => u * u * u * P[n] + 3 * u * u * t * c1[n] + 3 * u * t * t * c2[n] + t * t * t * Q[n]); };
      d1 = `M${P}C${c1} ${c2} ${Q}`; const path = right ? d1 : `M${Q}C${c2} ${c1} ${P}`, dot = p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(.23 * r).toFixed(1)}" fill="${GOLD}"/>`;
      const gap = far ? 14 * r : X(q.id) - X(l.id) - w - d[0] - .4 * r, size = (small ? .92 : 1) * r, rows = wrap(f.label, Math.max(4.5 * r, Math.min(12 * r, gap - r)), size); let best = null;
      for (const t of [.5, .44, .56, .38, .62, .32, .68, .26, .74]) { const c = on2(t), h = rows.length * size * 1.16 + .5 * r; for (const up of [0, -.7, .7, -1.4, 1.4, -2.2, 2.2, -3.2, 3.2]) { const b = plate(c[0], c[1] - h / 2 + up * r, rows, size, INK), hit = clash(b.box, 2), out = bound(b.box, 2, W - 2) + (b.box.b > floor - 2 ? 99 : 0), body = owners.some(z => { const zx = X(z.id); return !far && b.box.r > zx && b.box.l < zx + w + d[0] * .5 && b.box.b > top(z.id) + d[1]; }); const cost = (hit ? 100 : 0) + out * 5 + (body ? 40 : 0) + Math.abs(t - .5) * 8 + Math.abs(up) * 3; if (!best || cost < best.cost) best = { ...b, cost }; } }
      taken.push(best.box); o.push(`<g class="tie">${line(path, GOLD, small ? 1.3 : 1.6, 'draw')}${dot(P)}${dot(Q)}${best.svg}</g>`);
    });
    /* a sign by the line: how much went through, and which way */
    (s.flow || []).filter(f => !f.dash && !f.fresh && f.label).forEach(f => {
      const right = order[f.to] > order[f.from], a = owners[right ? order[f.to] - 1 : order[f.to]], b = owners[right ? order[f.to] : order[f.to] + 1], x0 = X(a.id) + w + d[0], x1 = X(b.id), cx = (x0 + x1) / 2, gap = x1 - x0, plain = /^\$[\d.,]+[KMB]?$/.test(f.label), c = f.tone === 'heir' ? GOLD : INK, z = plain ? (small ? 1.4 : 1.75) * r : (small ? .95 : 1.04) * r; let rows = plain ? [f.label] : wrap(f.label, Math.max(4.4 * r, Math.min(11 * r, gap - 1.5 * r)), z); const len = Math.min(gap * .62, 5.2 * r), over = wall != null && a.side !== b.side, make = (y, m = cx) => { const p = plate(m, y, rows, z, c, plain ? 'serif' : 'sans'), ay = p.box.b + .75 * r, l = over && Math.abs(m - wall) < 7 * r ? Math.max(x0 + .3 * r, Math.min(m - len / 2, wall - 1.7 * r)) : m - len / 2, q = over && Math.abs(m - wall) < 7 * r ? Math.min(x1 - .3 * r, Math.max(m + len / 2, wall + 1.7 * r)) : m + len / 2, n = .42 * r, [e, g] = right ? [q, -n] : [l, n]; p.arrow = { l, r: q, t: ay - .45 * r, b: ay + .45 * r }; p.box.b = p.box.b + .2 * r; p.all = { l: Math.min(p.box.l, l), r: Math.max(p.box.r, q), t: p.box.t, b: ay + .5 * r }; p.svg += line(`M${l} ${ay}H${q}`, c, small ? 1.4 : 1.8) + `<path d="M${e + (right ? 1 : -1) * 1.5} ${ay}l${g * 1.5} ${-n * .85}v${n * 1.7}z" fill="${c}"/>`; return p; };
      let best = null; const solid = owners.map(v => ({ l: X(v.id), r: X(v.id) + w + d[0], t: top(v.id) + d[1], b: floor })).filter(b => b.b - b.t > .5 * r - d[1]), ghost = this.left(s, i).map(([id, , to]) => ({ l: X(id), r: X(id) + w + d[0], t: floor - to * per + d[1], b: floor })), hit = (a, b, e = 0) => a.l < b.r + e && a.r > b.l - e && a.t < b.b + e && a.b > b.t - e;
      const seek = () => { const h = make(0).all.b, want = clamp(this.top + (floor - this.top) * .34, this.top, floor - h - r); for (let y = 0; y + h < floor - .3 * r; y += .4 * r) for (const dx of [0, .8, 1.6, 2.6, 3.6, 4.8, -.8, -1.6, -2.6, -3.6, -4.8]) { const p = make(y, (over ? wall : cx) + dx * r), b = p.all, cost = (this.regions && y < 2.3 * r ? 30 : 0) + taken.filter(q => hit(p.box, q, 3) || hit(p.arrow, q, 2)).length * 100 + solid.filter(q => hit(b, q, 2)).length * 70 + ghost.filter(q => hit(b, q)).length * 14 + bound(b, 2, W - 2) * 9 + Math.abs(y - want) / r + Math.abs(dx) * 2.2; if (!best || cost < best.cost) best = { ...p, cost }; } best ||= { ...make(want), cost: 999 }; };
      seek(); if (best.cost > 99 && rows.length > 1) { rows = [f.label]; seek(); } taken.push(best.box, best.arrow); o.push(best.svg);
    });
    if (this.marks) for (const [id, v] of Object.entries(this.marks)) { const y = floor - v / this.unit * per, x = X(id) - 1.4 * r, n = Math.max(wide(S(v), 1.7 * r, 'serif', 300), wide('exemption', r)), at = [[-.12, 1.1], [-1.5, -.35], [1.5, 2.7], [-2.2, -1.05], [2.2, 3.4], [-3, -1.85], [3, 4.2], [-4.4, -3.25], [4.4, 5.6], [-5.8, -4.65]].map(([a, b]) => { const q = { l: x - n, r: x, t: y + (a - 1.25) * r, b: y + (b + .25) * r }; return [a, b, taken.reduce((s, t) => s + Math.max(0, Math.min(q.r, t.r) - Math.max(q.l, t.l)) * Math.max(0, Math.min(q.b, t.b) - Math.max(q.t, t.t)), 0)]; }).reduce((a, b) => b[2] < a[2] - 1 ? b : a); o.push(say(x, y + at[0] * r, S(v), 1.7 * r, { f: 'serif', a: 'end', k: 'mk' }), say(x, y + at[1] * r, 'exemption', r, { a: 'end', c: SOFT, k: 'mk' })); }
    return o.join('');
  }

  /* ---------- moving ---------- */
  mark(st) { for (const p of Object.values(st)) p.forEach((q, j) => { q.cap = j === p.length - 1; q.top = q.low = true; }); return st; }
  still(i) { this.stop(); this.now = i; this.was = this.state[i]; this.mark(this.state[i]); this.draw(i); this.label(i); this.svg.classList.add('on'); }
  stop() { cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.raf = 0; }
  /* plays from one state to the next and gives back how long that takes */
  play(A, i, from, back = false, ready) {
    this.stop(); const B = back ? this.state[from] : this.state[i], a = back ? this.state[i] : A, lead = back ? from : i, other = back ? i : from; this.mark(a); this.mark(B);
    const P = plan(a, B, this.steps[lead], this.side, this.unit, other >= 0 && this.per[other] !== this.per[lead]); P.A = a; this.now = lead; this.was = a;
    const speed = (back ? 1.25 : 1) * this.pace, total = P.end / speed; this.svg.classList.remove('on');
    let t0 = 0; const tick = n => { t0 ||= n; const t = Math.min(P.end, (n - t0) * speed); this.draw(lead, back ? P.end - t : t, P, other >= 0 ? other : lead); if (t < P.end) this.raf = requestAnimationFrame(tick); else { this.now = i; this.draw(i); } };
    this.raf = requestAnimationFrame(tick); this.timer = setTimeout(() => { this.label(i); requestAnimationFrame(() => this.svg.classList.add('on')); if (ready) ready(); }, Math.max(240, total - 220)); return total + 260;
  }
  enter(i) { if (calm || !this.W) { this.still(i); return 0; } const none = Object.fromEntries(this.owners.map(o => [o.id, []])), first = i === 0 && moving(this.steps[0]).some(f => f.v > 0); this.names.innerHTML = this.notes.innerHTML = ''; return this.play(first ? before(this.state[0], this.steps[0], this.side, this.unit) : none, i, -1); }
  step(i) { const was = this.now; if (calm) { this.still(i); return 0; } if (i === was - 1) return this.play(null, i, was, true); return this.play(this.state[was], i, was); }
}
