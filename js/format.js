// Number formats used in captions, tanks and tables.
const t = (n, d) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
export function $(v) {                       // $927,000   $5.6 million   $25.7 million
  const s = v < 0 ? '−' : '', a = Math.abs(v);
  if (a >= 999500) return `${s}$${t(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2)} million`;
  if (a >= 1000) return `${s}$${t(Math.round(a / 1000) * 1000, 0)}`;
  return `${s}$${t(Math.round(a), 0)}`;
}
export function S(v) {                       // short form for tanks and bars: $927K   $5.6M
  const s = v < 0 ? '−' : '', a = Math.abs(v);
  if (a >= 999500) return `${s}$${t(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2)}M`;
  if (a >= 1000) return `${s}$${t(Math.round(a / 1000), 0)}K`;
  return `${s}$${t(Math.round(a), 0)}`;
}
export const pct = (v, d = 1) => `${t(v * 100, d)}%`;
