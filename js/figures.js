/* =====================================================================
   FIGURES: one block, keyed by year (exemptions) and month (IRS rates).
   The copy here always works. On opening, the page also reads the
   published files below and uses anything newer. Every number is checked
   before it's used; the last good copy is kept for next time.
   Yearly figures are reviewed each December. Rates are read from the IRS
   each month by .github/workflows/rates.yml. State figures are checked
   each month and reviewed each quarter; their copy is in js/states.js.
   ===================================================================== */
import { STATES } from './states.js';
export { STATES };
export const FIGURES = {
  2026: { fedExemption: 15000000, annualExclusion: 19000, gstExemption: 15000000, ilExemption: 4000000,
    source: 'IRS Rev. Proc. 2025-32; IRS Form 706 instructions; IRC §2631(c); Illinois Attorney General', lastVerified: '2026-12-14' },
  2027: { fedExemption: 15480000, annualExclusion: 20000, gstExemption: 15480000, ilExemption: 4000000,
    source: 'IRS Rev. Proc. 2026-35; IRS Form 706 instructions; IRC §2631(c); Illinois Attorney General', lastVerified: '2026-12-14' }
};
// Smaller yearly amounts, used on the back of the More strategies cards. Not in the shared file: review each December.
export const CAPS = {
  2026: { specialUse: 1460000, nonCitizenGift: 194000, installments: 1940000, source: 'IRS Rev. Proc. 2025-32', lastVerified: '2026-12-14' },
  2027: { specialUse: 1500000, nonCitizenGift: 201000, installments: 2010000, source: 'IRS Rev. Proc. 2026-35', lastVerified: '2026-12-14' }
};
export const RATES = {
  '2026-12': { r7520: 6.0, mid120: 5.91, short: 4.60, mid: 4.92, long: 5.36, ruling: 'Rev. Rul. 2026-24' }
};
/* ======================= end of figures ============================== */

const YEAR_URLS = ['https://devanaire02.github.io/figures/figures.json', 'https://raw.githubusercontent.com/devanaire02/figures/main/figures.json'];
const RATE_URLS = ['data/rates.json', 'https://devanaire02.github.io/estate-tax-strategies/data/rates.json'];
const STATE_URLS = ['https://devanaire02.github.io/figures/states.json', 'https://raw.githubusercontent.com/devanaire02/figures/main/states.json'];
const KEEP = 'aai_estate_figures_v1';
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;

function mergeYears(file) {
  let changed = false;
  for (const [k, y] of Object.entries((file && file.years) || {})) {
    const ok = /^20\d\d$/.test(k) && y && num(y.fedExemption, 1e6, 1e8) && num(y.gstExemption, 1e6, 1e8) && num(y.annualExclusion, 1e4, 1e5) && num(y.ilExemption, 1e6, 1e8)
      && typeof y.source === 'string' && y.source.length < 400 && !/[<>]/.test(y.source) && /^\d{4}-\d{2}-\d{2}$/.test(y.lastVerified || '');
    if (!ok || (FIGURES[k] && y.lastVerified <= FIGURES[k].lastVerified)) continue;
    FIGURES[k] = { fedExemption: y.fedExemption, annualExclusion: y.annualExclusion, gstExemption: y.gstExemption, ilExemption: y.ilExemption, source: y.source, lastVerified: y.lastVerified };
    changed = true;
  }
  return changed;
}
function mergeRates(file) {
  let changed = false;
  for (const [k, r] of Object.entries((file && file.months) || {})) {
    const ok = /^20\d\d-(0[1-9]|1[0-2])$/.test(k) && r && ['r7520', 'mid120', 'short', 'mid', 'long'].every(f => num(r[f], 0.1, 15))
      && Math.abs(Math.round(r.mid120 / 0.2) * 0.2 - r.r7520) < 1e-6 && typeof r.ruling === 'string' && /^Rev\. Rul\. 20\d\d-\d+$/.test(r.ruling);
    if (!ok || (RATES[k] && RATES[k].r7520 === r.r7520 && RATES[k].mid === r.mid)) continue;
    RATES[k] = { r7520: r.r7520, mid120: r.mid120, short: r.short, mid: r.mid, long: r.long, ruling: r.ruling };
    changed = true;
  }
  return changed;
}
/* A state's entry is used whole or not at all, so a date never moves without its figures. A state that adds or drops a tax,
   or changes how it figures one, is a change to this page: that entry is left alone until then. */
const HEIRS = ['spouse', 'children', 'grandchildren', 'sibling', 'friend'], day = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const rows = t => Array.isArray(t) && t.length < 40 && t.every((r, i) => Array.isArray(r) && r.length === 3 && r.every(v => num(v, 0, 1e10)) && r[2] <= 40 && (!i || r[0] > t[i - 1][0]));
const src = v => v && typeof v.t === 'string' && v.t.length < 200 && !/[<>]/.test(v.t) && typeof v.u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v.u);
const sound = (s, have) => s && day(s.checked) && !!s.estate === !!have.estate && !!s.inherit === !!have.inherit
  && (!s.estate || s.estate.method === have.estate.method && Object.entries(s.estate.byYear || {}).every(([y, v]) => /^20\d\d$/.test(y) && (v === null || num(v, 5e5, 1e8)))
    && rows(s.estate.table) && s.estate.table.some(r => r[2] > 0) && src(s.estate.source) && (!s.estate.checked || day(s.estate.checked)))
  && (!s.inherit || HEIRS.every(h => rows(s.inherit[h])) && s.inherit.children.length >= have.inherit.children.length && src(s.inheritSource));
const last = s => [s.checked, s.estate && s.estate.checked].filter(Boolean).sort().pop();
export function mergeStates(file) {
  let changed = false;
  for (const [k, have] of Object.entries(STATES)) {
    const s = file && file.states && file.states[k]; if (!sound(s, have) || s.checked < have.checked || last(s) < last(have)) continue;
    const n = JSON.parse(JSON.stringify(have)); n.checked = s.checked;
    if (s.estate) {
      const { byYear, table, indexed, source, checked } = s.estate;
      for (const [y, v] of Object.entries(byYear)) if (v !== null || !(y in n.estate.byYear)) n.estate.byYear[y] = v;
      Object.assign(n.estate, { table, indexed: !!indexed, source: { t: source.t, u: source.u } }); if (checked) n.estate.checked = checked;
    }
    if (s.inherit) { for (const h of HEIRS) n.inherit[h] = s.inherit[h]; n.inheritSource = { t: s.inheritSource.t, u: s.inheritSource.u }; }
    if (JSON.stringify(n) !== JSON.stringify(have)) { STATES[k] = n; changed = true; }
  }
  return changed;
}
try { const c = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (c) { mergeYears(c); mergeRates(c); mergeStates(c); } } catch (e) {}

async function readFirst(urls, use) {
  for (const u of urls) {
    try {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
      const r = await fetch(u, { signal: stop.signal, cache: 'no-cache' });
      const f = r.ok ? await r.json() : null; clearTimeout(t);
      if (f) return use(f);
    } catch (e) { /* blocked or offline: try the next address, then keep the copy in hand */ }
  }
  return false;
}
export async function refresh() {
  const got = await Promise.all([readFirst(YEAR_URLS, mergeYears), readFirst(RATE_URLS, mergeRates), readFirst(STATE_URLS, mergeStates)]);
  try { localStorage.setItem(KEEP, JSON.stringify({ years: FIGURES, months: RATES, states: STATES })); } catch (e) {}
  return got.some(Boolean);
}
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const years = () => Object.keys(FIGURES).map(Number).sort((a, b) => a - b);
export const capsFor = y => CAPS[y] || CAPS[Math.max(...Object.keys(CAPS))];
export function defaultYear() { const y = years(), now = new Date().getFullYear(); return y.filter(v => v <= now).pop() || y[0]; }
// The rate month in effect: this month, or the latest earlier one on file.
export function rateMonth() { const m = Object.keys(RATES).sort(), now = thisMonth(); return m.filter(k => k <= now).pop() || m[0]; }
export function currentRates() { const r = RATES[rateMonth()]; return { r7520: r.r7520 / 100, short: r.short / 100, mid: r.mid / 100, long: r.long / 100, ruling: r.ruling }; }
export const monthName = k => new Date(k + '-15T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
