// The picture: tanks of value on either side of one line, and arrows for what crosses it.
import { S } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
};
const widthOf = t => t.length * 7.7;                       // close enough for 15px labels
function wrap(text, max) {
  const lines = ['']; for (const w of text.split(' ')) {
    const i = lines.length - 1, next = lines[i] ? lines[i] + ' ' + w : w;
    if (lines[i] && widthOf(next) > max) lines.push(w); else lines[i] = next;
  } return lines;
}

export class Stage {
  constructor(svg) { this.svg = svg; }

  // tanks: from the strategy. over: true when an arrow has to pass above a tank, which needs headroom.
  build(tanks, over, size, regions) {
    const { svg } = this, W = this.W = Math.max(860, size.w), H = this.H = Math.max(372, size.h * (W / size.w));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren(); this.top = 0;
    const L = tanks.filter(t => t.side === 'L'), R = tanks.filter(t => t.side === 'R'), n = tanks.length;
    const tw = n === 2 ? Math.min(360, W * .27) : n === 3 ? W * .225 : W * .165;
    const m = n === 2 ? W * .13 : W * .022, gap = (W - 2 * m - n * tw) / (n - 1);
    this.yT = over ? 104 : 48; this.yB = H - 92; this.cap = this.yB - this.yT - 6; this.gap = gap; this.tw = tw;
    this.pos = {}; [...L, ...R].forEach((t, i) => { this.pos[t.id] = { x: m + i * (tw + gap), i }; });
    const line = this.line = m + L.length * (tw + gap) - gap / 2;
    el('rect', { class: 'in', x: 0, y: 0, width: line, height: H }, svg);
    el('rect', { class: 'out', x: line, y: 0, width: W - line, height: H }, svg);
    el('text', { class: 'region r-in', x: 18, y: 28 }, svg, regions[0]);
    el('text', { class: 'region r-out', x: W - 18, y: 28, 'text-anchor': 'end' }, svg, regions[1]);
    el('line', { class: 'the-line', x1: line, x2: line, y1: 0, y2: H }, svg);
    this.tanks = {};
    for (const t of tanks) {
      const { x } = this.pos[t.id], g = el('g', { class: 'tank' }, svg), cx = x + tw / 2;
      el('rect', { class: 'glass', x, y: this.yT, width: tw, height: this.yB - this.yT, rx: 3 }, g);
      const ticks = el('g', { class: 'ticks' }, g), fills = el('g', {}, g), labels = el('g', { class: 'seg-labels' }, g);
      el('line', { class: 'base', x1: x, x2: x + tw, y1: this.yB, y2: this.yB }, g);
      const value = el('text', { class: 'value', x: cx, y: this.yB + 34, 'text-anchor': 'middle' }, g);
      el('text', { class: 'name', x: cx, y: this.yB + 57, 'text-anchor': 'middle' }, g, t.name);
      el('text', { class: 'sub', x: cx, y: this.yB + 77, 'text-anchor': 'middle' }, g, t.sub);
      this.tanks[t.id] = { g, x, ticks, fills, labels, value, rects: {} };
    }
    this.flows = el('g', { class: 'flows' }, svg);
  }

  // max: what a full tank holds in this step (see scales below). The gauge marks move when it changes.
  show(step, max, animate = true) {
    if (max !== this.top) this.gauge(max);
    this.svg.classList.toggle('still', !animate);
    this.svg.classList.toggle('risk', !!step.risk);
    for (const [id, t] of Object.entries(this.tanks)) this.fill(t, (step.fill[id] || []).filter(s => s[0] > 0));
    this.flows.replaceChildren();
    for (const f of step.flow || []) this.arrow(f);
    if (animate) { void this.svg.getBoundingClientRect(); requestAnimationFrame(() => this.flows.querySelectorAll('.flow').forEach(f => f.classList.add('on'))); }
    else this.flows.querySelectorAll('.flow').forEach(f => f.classList.add('on'));
  }

  gauge(max) {
    this.top = max; this.max = max * 1.04;
    const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), by = [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= raw) || raw, n = Math.floor(max / by + 1e-9);
    for (const t of Object.values(this.tanks)) {
      t.ticks.replaceChildren();
      for (let i = 1; i <= n; i++) {
        const y = this.yB - i * by / this.max * this.cap;
        el('line', { x1: t.x + 1, x2: t.x + this.tw - 1, y1: y, y2: y }, t.ticks);
        if (i === n && y - this.yT > -6) el('text', { x: t.x + this.tw - 7, y: y + 14, 'text-anchor': 'end' }, t.ticks, S(i * by));
      }
    }
  }

  fill(t, segs) {
    const keep = new Set(); let y = this.yB; const total = segs.reduce((a, s) => a + s[0], 0);
    t.labels.replaceChildren();
    segs.forEach(([v, tone, label], i) => {
      const h = Math.max(3, v / this.max * this.cap), key = tone + i; y -= h; keep.add(key);
      let r = t.rects[key];
      if (!r) {
        r = t.rects[key] = el('rect', { class: 'seg s-' + tone, x: t.x + 1.5, width: this.tw - 3 }, t.fills);
        r.style.y = (y + h) + 'px'; r.style.height = '0px';
        void r.getBoundingClientRect();
      }
      r.style.y = y + 'px'; r.style.height = h + 'px';
      const text = label ? (segs.length > 1 ? `${label} ${S(v)}` : label) : segs.length > 1 ? S(v) : '';
      if (text) {
        const top = i === segs.length - 1, inside = h >= 25, cx = t.x + this.tw / 2;
        if (inside || top) {
          const lines = widthOf(text) > this.tw - 14 && h >= 46 ? wrap(text, this.tw - 14) : [text];
          const ty = inside ? y + h / 2 + 5 - (lines.length - 1) * 9 : y - 8;
          const g = el('g', { class: `seg-label l-${inside ? tone : 'above'}` }, t.labels);
          lines.forEach((l, k) => el('text', { x: cx, y: ty + k * 18, 'text-anchor': 'middle' }, g, l));
        }
      }
    });
    for (const [k, r] of Object.entries(t.rects)) if (!keep.has(k)) {   // leaving: drain to the base
      r.style.y = this.yB + 'px'; r.style.height = '0px'; delete t.rects[k];
      setTimeout(() => r.remove(), this.svg.classList.contains('still') ? 0 : 900);
    }
    t.value.textContent = total > 0 ? S(total) : '';
    t.value.classList.toggle('v-tax', total > 0 && segs.every(s => s[1] === 'tax'));
  }

  arrow({ from, to, label, tone, way = 'top', dash }) {
    const a = this.pos[from], b = this.pos[to], right = b.x > a.x, near = Math.abs(a.i - b.i) === 1;
    const g = el('g', { class: `flow f-${tone}${dash ? ' dash' : ''}` }, this.flows);
    const box = this.yB - this.yT; let d, tip, lx, ly, max;
    if (near) {
      const y = way === 'low' ? this.yB - box * .2 : this.yT + box * .36;
      const x1 = right ? a.x + this.tw + 5 : a.x - 5, x2 = right ? b.x - 5 : b.x + this.tw + 5, s = right ? 1 : -1;
      d = `M${x1} ${y}H${x2 - s * 11}`; tip = `M${x2} ${y}l${-s * 14} -8v16z`;
      lx = (x1 + x2) / 2; ly = y - 13; max = this.gap - 14;
    } else {
      const x1 = a.x + this.tw / 2, x2 = b.x + this.tw / 2, y = 66, s = right ? 1 : -1, r = 12;
      d = `M${x1} ${this.yT - 4}V${y + r}Q${x1} ${y} ${x1 + s * r} ${y}H${x2 - s * r}Q${x2} ${y} ${x2} ${y + r}V${this.yT - 16}`;
      tip = `M${x2} ${this.yT - 4}l-8 -14h16z`;
      // keep the label clear of the line itself
      lx = (x1 + x2) / 2; ly = y - 12; max = 400;
    }
    el('path', { class: 'shaft', d, pathLength: 1 }, g); el('path', { class: 'tip', d: tip }, g);
    const lines = wrap(label, max), w = Math.max(...lines.map(widthOf)) + 16, h = lines.length * 18 + 6;
    el('rect', { class: 'tag', x: lx - w / 2, y: ly - h + 4, width: w, height: h, rx: 3 }, g);
    lines.forEach((l, k) => el('text', { x: lx, y: ly - (lines.length - 1 - k) * 18 - 3, 'text-anchor': 'middle' }, g, l));
  }
}

// How much a full tank holds in each step. It stays the same until amounts more than double (after years of growth),
// then zooms out once, so early steps aren't tiny.
export function scales(steps) {
  const tops = steps.map(s => Math.max(1, ...Object.values(s.fill).map(t => t.reduce((a, x) => a + Math.max(0, x[0]), 0))));
  const out = []; let start = 0, max = tops[0];
  tops.forEach((v, i) => { if (v > max * 2) { for (let k = start; k < i; k++) out[k] = max; start = i; max = v; } else max = Math.max(max, v); });
  for (let k = start; k < tops.length; k++) out[k] = max;
  return out;
}
export const passesOver = (tanks, steps) => { const order = [...tanks.filter(t => t.side === 'L'), ...tanks.filter(t => t.side === 'R')].map(t => t.id);
  return steps.some(s => (s.flow || []).some(f => Math.abs(order.indexOf(f.from) - order.indexOf(f.to)) > 1)); };
