// One walk-through's picture on the page, and the same pictures side by side for Full view and paper.
import { Stage } from './stage.js';

let stage, key = '';
export const region = s => s.group === 'couple' ? ['Inside the couple’s taxable estates', 'Outside them'] : ['Inside your taxable estate', 'Outside it'];
const owners = s => s.tanks().map(t => ({ id: t.id, side: t.side, name: t.name, sub: t.sub }));
const scene = (s, r) => ({ owners: owners(s), steps: r.steps, regions: region(s) });

/* draw a strategy at step i. how: 'enter' brings the slabs in, anything else shows them at once. Gives back how long it takes */
export function open(box, s, r, i, how = 'enter') {
  if (!stage) stage = new Stage(box); key = s.id; stage.set(scene(s, r));
  if (how === 'enter') return stage.enter(i); stage.still(i); return 0;
}
export const step = i => stage.step(i);
export const unit = () => stage ? stage.unit : 0;
/* the kinds of money this strategy shows, for the key under the picture */
export function tonesIn(r) { const on = new Set(); for (const s of r.steps) { for (const list of Object.values(s.fill)) for (const [v, tone, , st] of list || []) if (v > 0) { if (tone === 'tax') { if (st > 0) on.add('st'); if (v - (st || 0) > 0) on.add('fed'); } else on.add(tone); } if ((s.flow || []).some(f => f.dash || f.fresh)) on.add('tie'); } return on; }

/* every step at once. size is the size of the type; wide is the room there is */
export function board(el, s, r, wide, size, across) {
  const n = r.steps.length, cols = across || (wide < 900 ? 2 : n === 4 ? (wide > 1500 ? 4 : 2) : 3), gap = 2 * size, W = Math.floor((wide - gap * (cols - 1)) / cols), H = Math.round(Math.min(W * .72, 25 * size));
  el.style.setProperty('--cols', cols);
  el.innerHTML = r.steps.map((q, i) => `<figure class="${q.risk ? 'risk' : ''}"><div class="mini" style="height:${H}px"></div><figcaption><h4><span>${i + 1}</span>${q.h}</h4><p>${q.say}</p></figcaption></figure>`).join('');
  [...el.querySelectorAll('.mini')].forEach((b, i) => new Stage(b, { W, H, r: Math.min(size * 1.1, W / 27), small: true }).set(scene(s, r)).still(i));
}
