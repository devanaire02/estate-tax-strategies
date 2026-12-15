// Checks the math against published examples and hand calculations. Run: node tests/engine.test.mjs
import { ilTax, estateTax, models, marginal, pvFactor, round7520, creditTable } from '../js/engine.js';
let bad = 0;
const near = (name, got, want, tol = 1) => { const ok = Math.abs(got - want) <= tol; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${Math.round(got * 100) / 100}${ok ? '' : ` (expected ${want})`}`); };
const yes = (name, v) => { if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${name}`); };
const fig = { fedExemption: 15e6, annualExclusion: 19000, gstExemption: 15e6, ilExemption: 4e6 };
const rates = { r7520: .06, short: .046, mid: .0492, long: .0536 };
const c = { state: 'IL', years: 20, growth: .06, drag: .01, married: true, fig, rates }, n = { ...c, state: 'none' };

console.log('Illinois Attorney General fact sheet examples');
near('$2M', ilTax(2e6), 0); near('$3M', ilTax(3e6), 0); near('$4M', ilTax(4e6), 0);
near('$3,000,100 with $1M of gifts', ilTax(3000100, 1e6), 28, 1);
near('$5M', ilTax(5e6), 285714, 1); near('$5M, half outside Illinois', ilTax(5e6) / 2, 142857, 1);
near('credit table at $10,040,000', creditTable(10040000), 1082800);

console.log('Federal');
near('$40M, two exemptions, no state', estateTax(40e6, 30e6, 'none').fed, 4e6);
near('marginal, no state', marginal('none'), .4, 1e-9);
{ const a = estateTax(60e6, 30e6, 'IL').total, b = estateTax(61e6, 30e6, 'IL').total; near('marginal in Illinois equals the next-dollar tax', (b - a) / 1e6, marginal('IL'), 1e-6); }

console.log('Section 7520');
for (const [m, r] of [[4.57, 4.6], [4.63, 4.6], [4.72, 4.8], [4.59, 4.6], [4.91, 5.0], [4.97, 5.0], [5.23, 5.2], [5.40, 5.4], [5.54, 5.6], [6.11, 6.2], [5.91, 6.0]]) near(`120% mid-term ${m}`, round7520(m), r, 1e-9);

console.log('Strategies');
{ const r = models.grat(n, { assets: 10e6, term: 3, growth: .10 });
  near('GRAT annuity', r.ann, 10e6 / ((1 - 1.06 ** -3) / .06)); near('GRAT remainder', r.rem, 13.31e6 - r.ann * 3.31, 1);
  near('GRAT present value of annuity equals the gift in (zeroed out)', r.ann * pvFactor(.06, 3), 10e6);
  near('GRAT that only matches the hurdle leaves nothing', models.grat(n, { assets: 10e6, term: 3, growth: .06 }).rem, 0, 1);
  yes('GRAT below the hurdle: nothing lost, nothing passes', models.grat(n, { assets: 10e6, term: 3, growth: .02 }).saved < 1 && models.grat(n, { assets: 10e6, term: 3, growth: .02 }).short); }
{ const r = models.flp(n, { assets: 10e6, share: .8, discount: .3 }); near('FLP counted gift', r.gift, 5.6e6); near('FLP tax saved = 40% of (outside - gift)', r.saved, .4 * (8e6 * 1.06 ** 20 - 5.6e6)); }
near('QPRT gift, 10 years at 6.0%', models.qprt(n, { home: 3e6, term: 10, growth: .04, rent: .04 }).gift, 3e6 / 1.06 ** 10);
{ const r = models.idgt({ ...n, drag: 0, years: 9 }, { sale: 10e6, seed: .1, term: 9, growth: .08 }); const fv = 11e6 * 1.08 ** 9 - 492000 * (1.08 ** 9 - 1) / .08 - 10e6; near('IDGT trust after the note', r.atNote, fv, 1); near('IDGT gift', r.gift, 1e6); }
near('SLAT: no tax drag, saved = 40% of growth', models.slat({ ...n, drag: 0 }, { gift: 10e6 }).saved, .4 * 10e6 * (1.06 ** 20 - 1));
{ const d = models.dynasty(n, { gift: 10e6, gen: 25, growth: 0 }); near('Dynasty: outright after three 40% taxes', d.outright[3], 2.16e6); near('Dynasty: trust', d.trust[3], 10e6); }
{ const r = models.crt(c, { stock: 5e6, basis: 5e5, payout: .06, term: 20 }); near('CRT tax on an outright sale', r.tax, 4.5e6 * .2875); near('CRT deduction', r.deduction, 5e6 * (1 - .06 / 1.06) ** 20); yes('CRT passes the 10% test', r.pass); }
{ const r = models.clat(n, { assets: 5e6, term: 20, growth: .08 }); near('CLAT payment', r.pay, 5e6 * .06 / (1 - 1.06 ** -20)); }
{ const r = models.couple({ ...n, growth: 0 }, { estate: 40e6, gap: 10, index: 0 }); near('Couple, portability, no growth', r.port.fed, 4e6); near('Couple, no election', r.simple.fed, 10e6); near('Couple, credit shelter equals portability without growth', r.shelter.total, r.port.total); }
{ const r = models.couple(c, { estate: 40e6, gap: 10, index: .025 }); yes('Couple: shelter beats portability with growth', r.shelter.total < r.port.total); near('Couple: Illinois piece', r.shelter.small, 4e6); near('Couple: Illinois-only piece', r.shelter.ilOnly, 11e6); yes('Heirs + tax = total', Math.abs(r.shelter.heirs + r.shelter.total - r.shelter.survivor - r.shelter.trust) < 1); }
{ const g = models.gifts(c, { people: 6, tuition: 60000 }); near('Gifts per year', g.yearly, 6 * 38000 + 60000); }
console.log(bad ? `\n${bad} FAILED` : '\nAll passed'); process.exit(bad ? 1 : 0);
