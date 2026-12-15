// Estate tax math. Pure functions, no page code, so tests/engine.test.mjs can check every number.
// Amounts in dollars. Every model is an annual, end-of-year illustration.

export const FED_RATE = 0.40;             // IRC 2001(c) top rate
export const GAIN_RATE = { IL: 0.20 + 0.038 + 0.0495, none: 0.20 + 0.038 }; // long-term gain + NIIT + Illinois
export const IL_FLOOR = 4e6;

/* ---------- annuity math ---------- */
export const grow = (v, r, n) => v * Math.pow(1 + r, n);
export const fvAnnuity = (p, r, n) => Math.abs(r) < 1e-9 ? p * n : p * (Math.pow(1 + r, n) - 1) / r;
export const pvFactor = (r, n) => Math.abs(r) < 1e-9 ? n : (1 - Math.pow(1 + r, -n)) / r;

/* ---------- federal and Illinois estate tax ---------- */
// State death tax credit table, IRC 2011 as it stood in 2001, which Illinois still uses: [over, base credit, rate]
const CREDIT = [[0,0,0],[40000,0,.008],[90000,400,.016],[140000,1200,.024],[240000,3600,.032],[440000,10000,.04],[640000,18000,.048],[840000,27600,.056],[1040000,38800,.064],[1540000,70800,.072],[2040000,106800,.08],[2540000,146800,.088],[3040000,190800,.096],[3540000,238800,.104],[4040000,290800,.112],[5040000,402800,.12],[6040000,522800,.128],[7040000,650800,.136],[8040000,786800,.144],[9040000,930800,.152],[10040000,1082800,.16]];
export function creditTable(adjTaxable) {
  if (adjTaxable <= 40000) return 0;
  let row = CREDIT[0];
  for (const b of CREDIT) if (adjTaxable >= b[0]) row = b;
  return row[1] + (adjTaxable - row[0]) * row[2];
}
// Illinois tax is deductible in working out Illinois tax, so it's solved by iteration (the Attorney General's
// "interrelated calculation"). Lifetime taxable gifts count toward the $4M threshold.
export function ilTax(estate, gifts = 0, floor = IL_FLOOR) {
  if (estate <= 0 || estate + gifts <= floor) return 0;
  let lo = 0, hi = estate;
  for (let i = 0; i < 80; i++) {
    const t = (lo + hi) / 2;
    const f = Math.min(creditTable(estate - t - 60000), FED_RATE * Math.max(0, estate - t + gifts - floor)) - t;
    if (f > 0) lo = t; else hi = t;
  }
  return (lo + hi) / 2;
}
export const stateTax = (estate, state, gifts = 0) => state === 'IL' ? ilTax(estate, gifts) : 0;
export const fedTax = (estate, stTax, exemption) => FED_RATE * Math.max(0, estate - stTax - exemption);
export function estateTax(estate, exemption, state, gifts = 0) {
  const st = stateTax(estate, state, gifts);
  const fed = FED_RATE * Math.max(0, estate - st + gifts - exemption);
  return { st, fed, total: st + fed, heirs: estate - st - fed };
}

/* ---------- the strategy examples ----------
   Each example assumes the rest of the estate already uses the exemption, so the next dollar is taxed at the top
   rate: 40% federal, plus Illinois at 16% of a tax-exclusive base (13.8%), which is deductible federally. */
export const ilTop = 0.16 / 1.16;
export const marginal = state => FED_RATE + (state === 'IL' ? (1 - FED_RATE) * ilTop : 0);
// estate = dollars left in the taxable estate at death; gift = exemption used during life.
// Illinois has no gift tax, so a lifetime gift is taxed only on the federal side.
function settle(estate, gift, state) { return marginal(state) * estate + FED_RATE * gift; }
function result(c, { base, inside, outside, gift, charity = 0, extra = {} }) {
  const taxBase = settle(base, 0, c.state), taxPlan = settle(inside, gift, c.state);
  return { base, inside, outside, gift, charity, taxBase, taxPlan, saved: taxBase - taxPlan,
    heirsBase: base - taxBase, heirsPlan: inside + outside - taxPlan, ...extra };
}

// c = shared settings: { state, years, growth, drag, fig, rates, married }
export const models = {
  /* ----- married couples: both deaths ----- */
  couple(c, p) {
    const W = p.estate, M = p.gap, g = c.growth, X = c.fig.fedExemption;
    const X2 = grow(X, p.index, M), half = W / 2;
    const out = {};
    const noPort = (dsue) => {
      const E = grow(W, g, M), t = estateTax(E, X2 + dsue, c.state);
      return { survivor: E, trust: 0, ilOnly: 0, ...t, heirs: E - t.total, exemption: X2 + dsue, stepUpLost: 0 };
    };
    out.simple = noPort(0);
    out.port = noPort(X);
    // Credit shelter plan. Illinois taxes a trust above $4M at the first death, so anything over that inside the
    // trust takes an Illinois-only marital election: free of federal tax, counted by Illinois at the second death.
    const B = Math.min(half, X), small = c.state === 'IL' ? Math.min(B, c.fig.ilExemption) : B, ilOnly = B - small;
    const marital = half - B;
    const surv = grow(W - B, g, M), trust = grow(B, g, M), ilPart = grow(ilOnly, g, M);
    const st = stateTax(surv + ilPart, c.state);
    const stSurv = surv + ilPart > 0 ? st * surv / (surv + ilPart) : 0;
    const fed = fedTax(surv, stSurv, X2);
    out.shelter = { survivor: surv, trust, trustStart: B, small, ilOnly, marital, st, fed, total: st + fed,
      heirs: surv + trust - st - fed, exemption: X2, stepUpLost: (trust - B) * GAIN_RATE[c.state] };
    // What Illinois would collect at the first death without the Illinois election
    out.ilFirstDeath = stateTax(B, c.state);
    // Tax at the first death if the half above the exemption didn't pass to a spouse or marital trust
    out.noMarital = estateTax(half, X, c.state);
    out.half = half; out.X2 = X2;
    return out;
  },
  gifts(c, p) {
    const per = c.fig.annualExclusion * (c.married ? 2 : 1), yearly = per * p.people + p.tuition;
    const fv = fvAnnuity(yearly, c.growth, c.years);
    return result(c, { base: fv, inside: 0, outside: fv, gift: 0, extra: { per, yearly, given: yearly * c.years,
      bad: p.tuition * c.years } });
  },
  ilit(c, p) {
    const room = c.fig.annualExclusion * (c.married ? 2 : 1) * p.people;
    const gift = Math.max(0, p.premium - room) * c.years;
    return result(c, { base: p.benefit, inside: 0, outside: p.benefit, gift, extra: { room, paid: p.premium * c.years } });
  },
  /* ----- discounts ----- */
  flp(c, p) {
    const moved = p.assets * p.share, gift = moved * (1 - p.discount);
    const f = grow(1, c.growth, c.years), base = p.assets * f;
    return result(c, { base, outside: moved * f, inside: base - moved * f, gift,
      extra: { moved, hidden: moved - gift, units: p.assets * (1 - p.share), gp: p.assets * 0.01 } });
  },
  qprt(c, p) {
    const gift = p.home / Math.pow(1 + c.rates.r7520, p.term), end = grow(p.home, p.growth, p.term);
    const after = Math.max(0, c.years - p.term), final = grow(p.home, p.growth, p.term + after);
    let rent = 0, rentPaid = 0;
    for (let y = 0; y < after; y++) { const r = grow(end, p.growth, y) * p.rent; rentPaid += r; rent = rent * (1 + c.growth) + r; }
    return result(c, { base: final + rent, inside: 0, outside: final + rent, gift, extra: { end, final, after, rentPaid, rent, moved: p.home } });
  },
  /* ----- freezes ----- */
  grat(c, p) {
    const ann = p.assets / pvFactor(c.rates.r7520, p.term);
    const rows = []; let v = p.assets, short = false, paid = 0;
    for (let y = 1; y <= p.term; y++) {
      const up = v * (1 + p.growth), pay = Math.min(ann, up);
      if (pay < ann - 0.5) short = true;
      paid += pay; v = up - pay; rows.push({ y, open: up, pay, left: v });
    }
    const rem = Math.max(0, v), after = Math.max(0, c.years - p.term);
    const total = grow(p.assets, p.growth, p.term), f = grow(1, c.growth, after);
    return result(c, { base: total * f, inside: (total - rem) * f, outside: rem * f, gift: 0,
      extra: { ann, rem, rows, short, paid, after } });
  },
  idgt(c, p) {
    const seed = p.sale * p.seed, rate = c.rates.mid, N = p.term, after = Math.max(0, c.years - N);
    const interest = p.sale * rate;
    let trust = seed + p.sale, you = 0, burn = 0;                    // you = interest received less tax paid for the trust
    for (let y = 1; y <= N; y++) {
      const tax = trust * c.drag; burn += tax;
      trust = trust * (1 + p.growth) - interest;
      you = you * (1 + c.growth - c.drag) + interest - tax;
    }
    trust -= p.sale; you += p.sale;                                  // balloon: the note is repaid
    const atNote = trust;
    for (let y = 0; y < after; y++) { const tax = Math.max(0, trust) * c.drag; burn += tax; trust *= 1 + c.growth; you = you * (1 + c.growth - c.drag) - tax; }
    const base = grow(grow(seed + p.sale, p.growth - c.drag, N), c.growth - c.drag, after);
    return result(c, { base, inside: you, outside: Math.max(0, trust), gift: seed, extra: { seed, interest, burn, atNote, rate, after, reval: p.sale * 0.25 } });
  },
  loan(c, p) {
    const rate = p.term > 9 ? c.rates.long : p.term > 3 ? c.rates.mid : c.rates.short, interest = p.loan * rate;
    const gross = grow(p.loan, p.growth, p.term), spread = gross - fvAnnuity(interest, p.growth, p.term) - p.loan;
    const after = Math.max(0, c.years - p.term), f = grow(1, c.growth, after);
    return result(c, { base: gross * f, inside: (gross - Math.max(0, spread)) * f, outside: Math.max(0, spread) * f, gift: 0, extra: { rate, interest, spread, after } });
  },
  /* ----- use the exemption ----- */
  slat(c, p) {
    let trust = p.gift, you = 0, burn = 0;
    for (let y = 0; y < c.years; y++) { const tax = trust * c.drag; burn += tax; trust *= 1 + c.growth; you = you * (1 + c.growth - c.drag) - tax; }
    return result(c, { base: grow(p.gift, c.growth - c.drag, c.years), inside: you, outside: trust, gift: p.gift, extra: { burn, room: c.fig.fedExemption - p.gift } });
  },
  dynasty(c, p) {
    // Same dollars, passed on outright or in trust. Your exemption covers the first transfer either way. After that
    // each generation's own estate is assumed to have used its exemption, so 40% comes off outright money each time.
    const step = grow(1, p.growth, p.gen);
    const outright = [p.gift], trust = [p.gift];
    for (let k = 1; k <= 3; k++) { outright.push(outright[k - 1] * step * (1 - FED_RATE)); trust.push(trust[k - 1] * step); }
    return { outright, trust, gift: p.gift, saved: trust[3] - outright[3] };
  },
  /* ----- charity ----- */
  crt(c, p) {
    const gain = p.stock - p.basis, tax = gain * GAIN_RATE[c.state], net = p.stock - tax;
    const adj = p.payout / (1 + c.rates.r7520), remainder = Math.pow(1 - adj, p.term);    // year-end payments
    const run = v => { let t = 0; for (let y = 0; y < p.term; y++) { const pay = v * (1 + c.growth) * p.payout; t += pay; v = v * (1 + c.growth) - pay; } return { t, v }; };
    const trust = run(p.stock), sold = run(net);
    return { gain, tax, net, deduction: p.stock * remainder, pass: remainder >= 0.10, remainder, income: trust.t, charity: trust.v, incomeSold: sold.t, leftSold: sold.v, first: p.stock * (1 + c.growth) * p.payout };
  },
  clat(c, p) {
    const pay = p.assets / pvFactor(c.rates.r7520, p.term);
    const run = g => {                                              // g(year): that year's return
      let v = p.assets, given = 0, empty = 0;
      for (let y = 1; y <= p.term; y++) { const up = v * (1 + g(y)), q = Math.min(pay, up); given += q; v = up - q; if (!empty && v < 1 && y < p.term) empty = y; }
      return { rem: v, given, empty };
    };
    const { rem: v, given } = run(() => p.growth), poor = run(y => y <= 3 ? -.10 : p.growth);
    const base = grow(p.assets, p.growth, p.term);
    return result(c, { base, inside: 0, outside: v, gift: 0, charity: given, extra: { pay, given, rem: v, poor, taxOnBase: settle(base, 0, c.state) } });
  },
  /* ----- cost basis ----- */
  basis(c, p) {
    const V = grow(p.asset, c.growth, c.years), gr = GAIN_RATE[c.state], m = marginal(c.state);
    const keepTaxed = { est: m * V, gain: 0 }, keepFree = { est: 0, gain: 0 };
    const giveTaxed = { est: FED_RATE * p.asset, gain: gr * Math.max(0, V - p.basis) }, giveFree = { est: 0, gain: gr * Math.max(0, V - p.basis) };
    const swap = { est: FED_RATE * p.asset, gain: 0 };
    const net = o => V - o.est - o.gain;
    return { V, gain: V - p.basis, gr, taxed: { keep: net(keepTaxed), give: net(giveTaxed), swap: net(swap) }, free: { keep: net(keepFree), give: net(giveFree) },
      parts: { keepTaxed, giveTaxed, swap, giveFree } };
  }
};

/* ---------- the twelve shorter strategies: one worked example each ---------- */
export const INCOME_TOP = 0.37;           // top federal income tax rate
// People still living, ages 70 to 109, per 100,000 births: IRS Table 2010CM, Treas. Reg. 20.2031-7(d)(7)(ii).
const LIVING = [77957.53, 76429.84, 74797.63, 73049.33, 71177.55, 69174.83, 67044.59, 64773.93, 62366.05, 59795.5, 57080.84, 54213.71, 51205.27, 48059.88, 44808.51, 41399.79, 37895.25, 34313.98, 30700.82, 27106.68, 23586.75, 20198.02, 16996.17, 14032.08, 11348.23, 8975.66, 6931.56, 5218.26, 3823.64, 2722.99, 1882.11, 1261.08, 818.26, 513.72, 311.88, 183.02, 103.8, 56.91, 30.17, 15.48];
// Value today of $1 a year for life, paid at year end, the way IRS Table S figures it. Ages 70 and up.
export function lifeFactor(age, i) {
  const l = a => LIVING[a - 70] || 0; let A = 0;
  for (let a = age; a < 110; a++) A += (l(a) - l(a + 1)) / l(age) * Math.pow(1 + i, age - a - 1);
  return (1 - A * (1 + i / 2)) / i;
}
export const examples = {
  // The preferred is paid first each year; the common is whatever the business is worth beyond the preferred.
  freeze({ value = 10e6, common = 1e6, rate = .08, years = 20 } = {}) {
    const preferred = value - common, pay = preferred * rate;
    const run = g => { let v = value, paid = 0; for (let y = 0; y < years; y++) { const up = v * (1 + g), q = Math.min(pay, up); paid += q; v = up - q; } return { v, paid, pref: Math.min(v, preferred), common: Math.max(0, v - preferred) }; };
    return { value, gift: common, preferred, pay, years, hurdle: pay / value, good: run(.10), slow: run(.05) };
  },
  scin({ worth = 5e6, note = 6e6, term = 10, dies = 4 } = {}) {
    const paid = note / term * dies; return { worth, note, term, dies, paid, canceled: note - paid, premium: note / worth - 1 };
  },
  annuity(c, { worth = 5e6, age = 70 } = {}) {
    const pay = worth / lifeFactor(age, c.rates.r7520); return { worth, age, pay, even: worth / pay, after: n => pay * n };
  },
  installments(c, caps, { estate = 40e6, business = 24e6 } = {}) {
    const tax = FED_RATE * Math.max(0, estate - c.fig.fedExemption), later = tax * business / estate;
    return { estate, business, share: business / estate, tax, later, now: tax - later, each: later / 10, low: Math.min(later, FED_RATE * caps.installments) };
  },
  specialUse(caps, { market = 6e6, farm = 3e6 } = {}) {
    const cut = Math.min(market - farm, caps.specialUse); return { market, farm, cut, counted: market - cut, saved: FED_RATE * cut, most: FED_RATE * caps.specialUse };
  },
  disclaimer(c, { estate = 12e6 } = {}) {
    const down = c.fig.ilExemption, all = ilTax(estate), part = ilTax(estate - down); return { estate, down, all, part, saved: all - part };
  },
  qdot(c, { estate = 25e6 } = {}) { const tax = FED_RATE * Math.max(0, estate - c.fig.fedExemption); return { estate, tax }; },
  ira({ ira = 2e6, stock = 2e6 } = {}) { const tax = INCOME_TOP * ira; return { ira, stock, tax, keepIra: ira - tax, more: stock - (ira - tax) }; },
  // Gifts count only above 0.5% of income, and itemized deductions lose 2/37 at the top bracket, so they save 35%.
  fund({ income = 5e6, gift = 1e6 } = {}) { const floor = .005 * income, counts = gift - floor; return { income, gift, floor, counts, saved: counts * INCOME_TOP * (1 - 2 / 37) }; },
  upstream(c, { worth = 5e6, basis = 5e5 } = {}) { const gain = worth - basis; return { worth, basis, gain, rate: GAIN_RATE[c.state], tax: gain * GAIN_RATE[c.state], ilParent: ilTax(worth) }; },
  // Illinois figures its tax on everything, then charges the share of the property that's in Illinois.
  moving({ estate = 20e6, house = 2e6 } = {}) { const stay = ilTax(estate), left = stay * house / estate; return { estate, house, stay, left, share: house / estate, saved: stay - left }; }
};

// Section 7520 rate is 120% of the mid-term AFR, rounded to the nearest 0.2%.
export const round7520 = mid120 => Math.round(mid120 / 0.2) * 0.2;
