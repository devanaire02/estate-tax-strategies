// The slab: one solid piece of money, seen a little from the right and from above.
// One meaning for each material. Gold is the family's. Grey is what the estate tax still counts. Black is state tax. Copper is federal tax.
// White with dots is charity. An outline instead of a solid slab means a promise, or value that moved without being counted.

const MAT = {
  grey:   { f: ['#dfdbd2', '#b9b3a6'], t: ['#efebe3', '#d8d3c8'], s: ['#a8a295', '#7d776b'], e: '#fdfcf8', j: '#7f796d' },
  stone:  { f: ['#ebe8e1', '#cbc6bb'], t: ['#faf8f4', '#eeebe4'], s: ['#b9b3a7', '#908a7e'], e: '#ffffff', j: '#8f897d' },
  gold:   { f: ['#ecd094', '#c08f41'], t: ['#faecc9', '#eed49b'], s: ['#b38739', '#83591c'], e: '#fff4d6', j: '#7d5619' },
  growth: { f: ['#f6e6bd', '#d9b671'], t: ['#fef7e3', '#f7e8c0'], s: ['#c8a25d', '#9b7434'], e: '#fffbec', j: '#94702f' },
  black:  { f: ['#4c4844', '#1f1d1b'], t: ['#716c64', '#534f49'], s: ['#262421', '#0d0c0b'], e: '#938d82', j: '#000000' },
  copper: { f: ['#cf7a3f', '#9c4915'], t: ['#dd9560', '#c97c44'], s: ['#8c4414', '#5c2a0a'], e: '#f0bd92', j: '#4f2408' },
  white:  { f: ['#ffffff', '#ece8df'], t: ['#ffffff', '#f7f5f0'], s: ['#d6d1c6', '#b3ada0'], e: '#ffffff', j: '#a39d90' }
};
const LINE = { gold: ['#a1782c', '#e9c988'], growth: ['#a1782c', '#e9c988'], grey: ['#7b7569', '#b5aea0'], stone: ['#7b7569', '#b5aea0'] };
// what each kind of money in js/strategies.js is made of: [material, outline only]
export const LOOK = { heir: ['gold', 0], heirgrow: ['growth', 0], skip: ['gold', 1], own: ['grey', 0], back: ['grey', 0], count: ['grey', 0], grow: ['stone', 0], note: ['grey', 1], st: ['black', 0], fed: ['copper', 0], tax: ['copper', 0], charity: ['white', 0] };

const clear = (c, hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
const ramp = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(Array.isArray(s) ? s[0] : i / (stops.length - 1), Array.isArray(s) ? s[1] : s)); return g; };
const shape = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };

/* One slab. x, y is the top left corner of its front. cell: the top and bottom of the whole slab this is part of, so a cut piece
   keeps the same light. edge: 1 when its top is the top of a slab, 0 when it's only cut there. d: how far the side runs back. */
export function slab(c, x, y, w, h, tone, { d, cell = [y, y + h], edge = 1, alpha = 1, foot = 1, cap = 1 } = {}) {
  if (alpha <= .004 || h <= 0) return;
  const [mat, hollow] = LOOK[tone] || [tone, 0], [dx, dy] = d, r = x + w, b = y + h; c.save(); c.globalAlpha *= alpha;
  if (hollow) {
    const [line, fill] = LINE[mat];
    shape(c, [[r, y], [r + dx, y + dy], [r + dx, b + dy], [r, b]]); c.fillStyle = clear(c, line, .12); c.fill();
    if (cap) { shape(c, [[x, y], [x + dx, y + dy], [r + dx, y + dy], [r, y]]); c.fillStyle = clear(c, fill, .24 * cap); c.fill(); }
    c.fillStyle = ramp(c, x, 0, r, 0, clear(c, fill, .34), clear(c, '#ffffff', .3), clear(c, fill, .3)); c.fillRect(x, y, w, h);
    c.strokeStyle = line; c.lineWidth = Math.max(1, w / 165); const u = Math.max(3.2, w / 36); c.setLineDash([u, u * .8]);
    c.beginPath(); c.moveTo(x, b); c.lineTo(x, y); c.moveTo(r, y); c.lineTo(r, b); c.moveTo(r + dx, y + dy); c.lineTo(r + dx, b + dy); c.stroke();
    const more = (k, pts) => { if (k < .02) return; c.save(); c.globalAlpha *= k; c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); c.restore(); };
    more(edge, [[x, y], [r, y], [r + dx, y + dy]]); more(cap, [[x, y], [x + dx, y + dy], [r + dx, y + dy]]); more(foot, [[x, b], [r, b], [r + dx, b + dy]]);
    c.restore(); return;
  }
  const m = MAT[mat], [c0, c1] = cell, thin = h < 5;
  /* side, then top, then front */
  shape(c, [[r - .4, y], [r + dx, y + dy], [r + dx, b + dy], [r - .4, b]]); c.fillStyle = ramp(c, r, c0 + dy, r + dx * .7, c1, m.s[0], m.s[1]); c.fill();
  shape(c, [[x, y + .5], [x + dx, y + dy], [r + dx, y + dy], [r, y + .5]]); c.fillStyle = ramp(c, x, 0, r + dx, 0, m.t[1], [.34, m.t[0]], [1, m.t[1]]); c.fill();
  c.fillStyle = ramp(c, x + w * .3, c0, x + w * .42, c1, m.f[0], m.f[1]); c.fillRect(x, y, w, h);
  c.fillStyle = ramp(c, x, 0, r, 0, [0, 'rgba(255,255,255,.04)'], [.24, 'rgba(255,255,255,.26)'], [.46, 'rgba(255,255,255,.06)'], [.72, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.12)']); c.fillRect(x, y, w, h);
  if (mat === 'white') { const s = Math.max(5, w / 26); c.fillStyle = 'rgba(96,90,78,.5)'; for (let j = s * .6 + c0; j < c1 - s * .25; j += s) if (j > y + 1 && j < b - 1) for (let i = s * .6; i < w - s * .3; i += s) { c.beginPath(); c.arc(x + i, j, s * .12, 0, 7); c.fill(); } }
  /* the light along the top edge, and the seam under it */
  const q = Math.max(1, Math.min(1.8, w / 130));
  if (edge) { c.save(); c.globalAlpha *= edge; c.fillStyle = m.e; c.fillRect(x, y, w, thin ? .8 : q); c.restore(); }
  if (!thin) { c.strokeStyle = clear(c, m.e, .5); c.lineWidth = .8; c.beginPath(); c.moveTo(r, y); c.lineTo(r, b); c.stroke(); }
  if (foot) { c.strokeStyle = clear(c, m.j, .72 * foot); c.lineWidth = thin ? .7 : q * .72; c.beginPath(); c.moveTo(x, b - .5); c.lineTo(r, b - .5); c.lineTo(r + dx, b + dy - .5); c.stroke(); }
  if (mat === 'white') { c.strokeStyle = clear(c, m.j, .8); c.lineWidth = .9; c.beginPath(); c.moveTo(x, b); c.lineTo(x, y); c.lineTo(x + dx, y + dy); c.lineTo(r + dx, y + dy); c.lineTo(r + dx, b + dy); c.stroke(); }
  c.restore();
}

/* a soft shadow on the floor under a stack, or under a slab in the air (less of it, the higher it is) */
export function shadow(c, x, floor, w, dx, strength = 1) {
  const cx = x + w / 2 + dx * .8, rx = w * .72, ry = Math.max(6, w * .075), g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  [[0, .44], [.45, .3], [.75, .1], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(50,40,24,${a * strength})`));
  c.save(); c.translate(cx, floor); c.scale(rx, ry); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
}
/* the floor is polished: a hint of the bottom slab shows in it */
export function mirror(c, x, floor, w, depth, tone, alpha = 1) {
  const [mat, hollow] = LOOK[tone]; if (hollow || alpha < .02) return; const m = MAT[mat];
  c.save(); c.globalAlpha *= alpha; c.fillStyle = ramp(c, 0, floor, 0, floor + depth, clear(c, m.f[1], .42), clear(c, m.f[1], 0)); c.fillRect(x, floor, w, depth); c.restore();
}
/* where slabs used to be */
export function trace(c, x, floor, w, per, from, to, d, alpha = 1) {
  if (to - from < .02 || alpha <= .01) return; const [dx, dy] = d, top = floor - to * per, low = floor - from * per; c.save(); c.globalAlpha *= alpha;
  c.fillStyle = 'rgba(255,253,248,.3)'; c.fillRect(x, top, w, low - top); c.strokeStyle = 'rgba(112,104,88,.5)'; c.lineWidth = 1; c.beginPath(); c.rect(x, top, w, low - top);
  for (let u = Math.ceil(from + .001); u < to - .02; u++) { c.moveTo(x, floor - u * per); c.lineTo(x + w, floor - u * per); }
  c.moveTo(x, top); c.lineTo(x + dx, top + dy); c.lineTo(x + w + dx, top + dy); c.lineTo(x + w, top); c.moveTo(x + w + dx, top + dy); c.lineTo(x + w + dx, low + dy); c.stroke(); c.restore();
}
/* an empty place on the floor, waiting */
export function spot(c, x, floor, w, d, gold, alpha = 1) {
  if (alpha <= .01) return; const [dx, dy] = d; c.save(); c.globalAlpha *= alpha; shape(c, [[x, floor - 1], [x + dx, floor + dy], [x + w + dx, floor + dy], [x + w, floor - 1]]);
  c.fillStyle = 'rgba(255,253,248,.55)'; c.fill(); c.strokeStyle = gold ? '#a1782c' : '#8a8477'; c.lineWidth = 1.1; const u = Math.max(3, w / 40); c.setLineDash([u, u * .8]); c.stroke(); c.restore();
}
/* the room: shade on the inside of the line, light on the outside, and the floor */
export function room(c, W, H, floor, deep, wall, { left = 0, top = 0, soft = 0 } = {}) {
  if (wall != null) {
    c.fillStyle = ramp(c, left, 0, wall, 0, `rgba(205,199,186,${soft ? 0 : .26})`, [.55, 'rgba(198,191,177,.3)'], [1, 'rgba(178,170,153,.52)']); c.fillRect(left, top, wall - left, floor - top);
    c.fillStyle = ramp(c, 0, top, 0, floor, 'rgba(255,253,248,.35)', [.5, 'rgba(255,253,248,0)'], [1, 'rgba(120,110,88,.1)']); c.fillRect(left, top, wall - left, floor - top);
    const g = c.createRadialGradient(wall, floor * .55, 0, wall, floor * .55, (W - wall) * .9); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(wall, top, W - wall, floor - top);
  }
  c.fillStyle = ramp(c, 0, floor, 0, floor + deep, 'rgba(141,132,114,.26)', 'rgba(141,132,114,.02)'); c.fillRect(left, floor, W - left, deep);
}
export function edges(c, W, floor, deep, wall, { left = 0, top = 0, thick = 4 } = {}) {
  c.fillStyle = '#171717'; c.fillRect(left, floor - 1, W - left, 2); if (wall != null) c.fillRect(wall - thick / 2, top, thick, floor + deep - top);
}
/* size a canvas for a sharp picture, whatever the zoom */
export function fit(canvas, W, H, most = 2) { const k = Math.min(most, Math.max(1, devicePixelRatio || 1)); if (canvas.width !== Math.round(W * k) || canvas.height !== Math.round(H * k)) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); } const c = canvas.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); return c; }

/* ---------- timing, shared by everything that moves ---------- */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 3);
/* up off one stack, over, and down on another */
export function arc(x0, y0, x1, y1, high, t) { const a = (8 * high - y0 - y1) / 6, s = 1 - t, dx = (x1 - x0) * .1; return [s * s * s * x0 + 3 * s * s * t * (x0 + dx) + 3 * s * t * t * (x1 - dx) + t * t * t * x1, s * s * s * y0 + 3 * s * s * t * a + 3 * s * t * t * a + t * t * t * y1]; }
