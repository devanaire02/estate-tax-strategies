// The small slab pictures: one for each kind of strategy, and the pieces in the keys.
import { slab, shadow, trace, room, edges } from './slabs.js';

const paint = (W, H, draw, k = 2) => { const e = document.createElement('canvas'); e.width = W * k; e.height = H * k; const c = e.getContext('2d'); c.scale(k, k); draw(c); return e.toDataURL(); };
/* one slab on its own, for a key */
const chips = {};
export const chip = tone => chips[tone] ||= tone === 'tie'
  ? paint(44, 20, c => { c.strokeStyle = '#80591a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(5, 14); c.bezierCurveTo(14, 1, 30, 1, 39, 14); c.stroke(); c.fillStyle = '#80591a'; for (const x of [5, 39]) { c.beginPath(); c.arc(x, 14, 2.6, 0, 7); c.fill(); } }, 3)
  : paint(44, 20, c => slab(c, 1, 8, 34, 10, tone, { d: [8, -6] }), 3);

/* what each kind of strategy does to the line. [tone, height] from the floor up; out: what left */
const WAYS = {
  couple: [[['own', 1], ['own', 1]], [['heir', 1], ['heir', 1]], 2],
  simple: [[['own', 1], ['own', 1], ['own', .3]], [['heir', .3], ['heir', .3], ['heir', .3], ['heir', .3]], .7],
  discount: [[['own', 1]], [['heir', 1], ['heir', 1], ['skip', 1]], 3],
  freeze: [[['own', 1], ['own', 1], ['own', 1]], [['heirgrow', 1], ['heirgrow', 1]], 0],
  exempt: [[['own', 1]], [['heir', 1], ['heirgrow', 1], ['heirgrow', 1], ['heirgrow', 1]], 1],
  charity: [[['own', 1]], [['heir', 1], ['heir', 1], ['charity', 1], ['charity', 1]], 1],
  basis: [[['own', 1], ['own', 1], ['own', 1]], [['heir', 1]], 0]
};
export function glyph(id) {
  const [L, R, out] = WAYS[id], W = 150, H = 92, floor = 82, per = 14, w = 42, d = [9, -5], wall = 76;
  return `<img class="glyph" alt="" width="${W}" height="${H}" src="${paint(W, H, c => {
    room(c, W, H, floor, 8, wall); let at = 0;
    for (const [list, x, gone] of [[L, 15, out], [R, 92, 0]]) { shadow(c, x, floor, w, d[0]); at = 0; const high = list.reduce((a, q) => a + q[1], 0); if (gone) trace(c, x, floor, w, per, high, high + gone, d); list.forEach(([tone, h], i) => { slab(c, x, floor - (at + h) * per, w, h * per, tone, { d, cap: i === list.length - 1 ? 1 : 0 }); at += h; }); }
    edges(c, W, floor, 8, wall, { thick: 2.4 });
  }, 3)}">`;
}
