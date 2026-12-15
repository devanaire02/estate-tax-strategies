// Number formats used in captions, tanks and tables.
const t = (n, d) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
export function $(v) {                       // $927,000   $5.6 million   $25.7 million
  const s = v < 0 ? '−' : '', a = Math.abs(v);
  if (a >= 999.5e6) return `${s}$${t(a / 1e9, 2)} billion`;
  if (a >= 999500) return `${s}$${t(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2)} million`;
  if (a >= 1000) return `${s}$${t(Math.round(a / 1000) * 1000, 0)}`;
  return `${s}$${t(Math.round(a), 0)}`;
}
export function S(v) {                       // short form for tanks and bars: $927K   $5.6M
  const s = v < 0 ? '−' : '', a = Math.abs(v);
  if (a >= 999.5e6) return `${s}$${t(a / 1e9, 2)}B`;
  if (a >= 999500) return `${s}$${t(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2)}M`;
  if (a >= 1000) return `${s}$${t(Math.round(a / 1000), 0)}K`;
  return `${s}$${t(Math.round(a), 0)}`;
}
export const pct = (v, d = 1) => `${t(v * 100, d)}%`;

// What a box that can be typed in shows: every digit that was typed, up to a thousand dollars.
const tidy = (v, long) => { const a = Math.abs(v); return a >= 1e9 ? `$${t(a / 1e9, 3)}${long ? ' billion' : 'B'}` : a >= 1e6 ? `$${t(a / 1e6, 3)}${long ? ' million' : 'M'}` : a >= 1000 ? (long ? `$${t(a, 0)}` : `$${t(a / 1000, 1)}K`) : `$${t(a, 0)}`; };
export const exact = v => tidy(v, true), exactS = v => tidy(v, false);
// Reads 40, 40m, $12.5 million, 8,500,000 or 750k. A bare number under 1,000 means millions (or thousands, where unit says so).
export function readMoney(s, unit = 1e6) {
  const m = String(s).toLowerCase().replace(/[$,\s]/g, '').match(/^(\d+\.?\d*|\.\d+)(k|thousand|m|mm|mil|million|b|bn|billion)?$/);
  if (!m) return NaN;
  const n = parseFloat(m[1]), w = m[2];
  return n * (!w ? (n < 1000 ? unit : 1) : w === 'k' || w === 'thousand' ? 1e3 : w[0] === 'b' ? 1e9 : 1e6);
}
export const readPct = s => { const m = String(s).replace(/\s/g, '').match(/^(\d+\.?\d*|\.\d+)%?$/); return m ? parseFloat(m[1]) / 100 : NaN; };
export const readCount = s => { const m = String(s).match(/\d+/); return m ? +m[0] : NaN; };
