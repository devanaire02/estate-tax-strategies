// The walk-throughs. Each one lists its inputs, the tanks in the picture, the steps, and what changes hands.
// c = shared settings, p = this strategy's inputs, m = the model's results (js/engine.js).
//
// A step: { t: short name, h: headline, say: text, fill: {tank: [segments]}, flow: [arrows], meter }
//   segment: [value, tone, label, state share]
//            gold: heir, heirgrow (the family's), skip (moved without using exemption)   grey: own, grow, back, count (still counted, paid back or
//            exemption used), note (a promise)   tax: black for the state share, copper for the rest   charity: dotted
//   arrow:   { from, to, label, tone, v, comb, dash, tick }   v: dollars that move   comb: paid in this many parts
//            dash: a right or a promise, no dollars move now   tick: small yearly payments, not added up
//   meter:   [[label, value, tone, state share], [...], [label, value]]   two bars and a result
// How each picture is laid out is in js/stage.js.
import { models, GAIN_RATE, FED_RATE, grow, marginal, ilTop } from './engine.js';
import { $, S, pct, exactS, readMoney, readPct, readCount } from './format.js';

const money = (k, label, min, max, step, def) => ({ k, label, min, max, step, def, f: exactS, read: s => readMoney(s, max < 1e6 ? 1e3 : 1e6) });
const rate = (k, label, min, max, step, def) => ({ k, label, min, max, step, def, f: v => pct(v, 2), read: readPct });
const yrs = (k, label, min, max, def) => ({ k, label, min, max, step: 1, def, f: v => `${v} years`, read: readCount });
const count = (k, label, min, max, def) => ({ k, label, min, max, step: 1, def, f: v => `${v}`, read: readCount });
const IL = c => c.state === 'IL';
// the state's part of a tax: estate tax on these dollars at the top rate, and tax on a gain
const stEstate = (c, v) => IL(c) ? ilTop * v : 0, stGain = (c, v) => IL(c) ? .0495 * v : 0;
const taxName = c => IL(c) ? 'federal and Illinois estate tax' : 'federal estate tax';

export const GROUPS = [
  { id: 'couple', name: 'Married couples', line: 'Use both exemptions, not one' },
  { id: 'simple', name: 'Everyday moves', line: 'Give, and cover the bill, without using exemption' },
  { id: 'discount', name: 'Discounts', line: 'Move more than the IRS counts' },
  { id: 'freeze', name: 'Freezes', line: 'Keep today’s value, pass on the growth' },
  { id: 'exempt', name: 'Use the exemption', line: 'Move it once, and let it grow outside' },
  { id: 'charity', name: 'Charity', line: 'Split an asset between family and a cause' },
  { id: 'basis', name: 'Cost basis', line: 'Weigh estate tax against capital gains tax' }
];

export const STRATEGIES = [

/* ============================ MARRIED COUPLES ============================ */
{
  id: 'portability', group: 'couple', name: 'Portability', short: 'Portability election',
  title: 'Portability: <em>keep the first spouse’s exemption</em>',
  line: 'When one spouse dies, the other can claim whatever exemption went unused. It takes one estate tax return, even when no tax is due.',
  inputs: [money('estate', 'The couple’s estate', 10e6, 150e6, 1e6, 40e6), yrs('gap', 'Years between the two deaths', 1, 30, 10), rate('index', 'Yearly increase in the exemption', 0, .04, .0025, .025)],
  run: (c, p) => models.couple(c, p),
  tanks: () => [{ id: 'a', side: 'L', name: 'First spouse', sub: 'half the estate' }, { id: 'b', side: 'L', name: 'Surviving spouse', sub: 'then owns it all' }, { id: 'h', side: 'R', name: 'Children', sub: 'what they receive' }],
  steps(m, c, p) {
    const X = c.fig.fedExemption, both = m.half * 2;
    return [
      { t: 'Two exemptions', h: 'Each spouse starts with an exemption', say: `In ${c.year} each person can pass ${$(X)} free of federal estate tax. This couple owns ${$(both)}, split evenly.`,
        fill: { a: [[m.half, 'own']], b: [[m.half, 'own']], h: [] }, meter: [['First spouse’s exemption', X, 'count'], ['Second spouse’s exemption', X, 'count'], null] },
      { t: 'First death', h: 'Everything passes to the survivor, tax-free', say: 'Transfers between spouses aren’t taxed, so nothing is due. But nothing used the first spouse’s exemption either.',
        fill: { a: [], b: [[both, 'own']], h: [] }, flow: [{ from: 'a', to: 'b', label: S(m.half), tone: 'own', v: m.half }], meter: [['First spouse’s exemption, unused', X, 'open'], ['Survivor’s own exemption', X, 'count'], null] },
      { t: 'File Form 706', h: 'One return carries the unused exemption over', say: `The executor files Form 706 and elects portability. The survivor now holds ${$(X * 2)} of exemption. When no return is otherwise due, there’s a simplified late election for up to five years after the death.`,
        fill: { a: [], b: [[both, 'own']], h: [] }, flow: [{ from: 'a', to: 'b', label: `${S(X)} exemption`, tone: 'heir', dash: 1 }], meter: [['Carried over from the first spouse', X, 'count'], ['Survivor’s own exemption', X, 'count'], null] },
      { t: 'Second death', h: `${p.gap} years later, the survivor’s estate is taxed`, say: `At ${pct(c.growth, 1)} a year the estate reaches ${$(m.port.survivor)}. The survivor’s own exemption has been indexed up; the carried-over amount stays frozen at ${$(X)}. Together they shelter ${$(m.port.exemption)}.`,
        fill: { a: [], b: [[m.port.total, 'tax', 'Estate tax', m.port.st]], h: [[m.port.heirs, 'heir']] }, flow: [{ from: 'b', to: 'h', label: S(m.port.heirs), tone: 'heir', v: m.port.heirs }],
        meter: [['Estate tax without the election', m.simple.total, 'tax', m.simple.st], ['Estate tax with it', m.port.total, 'tax', m.port.st], ['Saved by filing one return', m.simple.total - m.port.total]] },
      { t: 'If it goes wrong', risk: 1, h: 'A late or incomplete return loses the exemption', say: 'In Estate of Rowland, the Tax Court denied the carryover because the first spouse’s return was late and left out required values. The survivor’s estate was left with one exemption. A carried-over exemption can also be lost if the survivor remarries and the new spouse dies first.',
        fill: { a: [], b: [[m.simple.total, 'tax', 'Estate tax', m.simple.st]], h: [[m.simple.heirs, 'heir']] }, flow: [{ from: 'b', to: 'h', label: S(m.simple.heirs), tone: 'heir', v: m.simple.heirs }],
        meter: [['Estate tax without the election', m.simple.total, 'tax', m.simple.st], ['Estate tax with it', m.port.total, 'tax', m.port.st], ['Cost of missing it', m.simple.total - m.port.total, 'bad']] }
    ];
  },
  rows: (m) => ({ head: ['At the second death', 'No election', 'With portability'], body: [['Estate', $(m.simple.survivor), $(m.port.survivor)], ['Federal exemption available', $(m.simple.exemption), $(m.port.exemption)], ['Illinois estate tax', $(m.simple.st), $(m.port.st)], ['Federal estate tax', $(m.simple.fed), $(m.port.fed)], ['To children', $(m.simple.heirs), $(m.port.heirs)]] }),
  sum: (m, c) => ({ put: $(m.half) + ' at the first death', moved: 0, counted: 0, saved: m.simple.total - m.port.total, note: 'Carries an exemption over' }),
  keep: ['Everything. The survivor owns it all outright', 'A full step-up in cost basis at both deaths'],
  give: ['Growth after the first death stays taxable', 'No protection from creditors, remarriage or later spending', 'The GST exemption doesn’t carry over', 'Illinois doesn’t recognize it'],
  who: ['Files the estate and confirms who inherits', 'Prepares Form 706 with full values, on time', 'Gathers date-of-death values and tracks the deadline'],
  law: 'IRC §2010(c); Rev. Proc. 2022-32; Estate of Rowland v. Commissioner (Tax Court, 2025)'
},
{
  id: 'credit-shelter', group: 'couple', name: 'Credit shelter trust', short: 'Credit shelter trust',
  title: 'Credit shelter trust: <em>the family trust</em>',
  line: 'Also called a bypass, family or “B” trust. The first spouse’s exemption fills a trust the survivor can use. It skips federal estate tax at the second death, however much it grows.',
  inputs: [money('estate', 'The couple’s estate', 10e6, 150e6, 1e6, 40e6), yrs('gap', 'Years between the two deaths', 1, 30, 10), rate('index', 'Yearly increase in the exemption', 0, .04, .0025, .025)],
  run: (c, p) => models.couple(c, p),
  tanks: () => [{ id: 'a', side: 'L', name: 'First spouse', sub: 'half the estate' }, { id: 'b', side: 'L', name: 'Surviving spouse', sub: 'own half + marital trust' }, { id: 't', side: 'R', name: 'Credit shelter trust', sub: 'survivor can benefit' }, { id: 'h', side: 'R', name: 'Children', sub: 'what they receive' }],
  steps(m, c, p) {
    const s = m.shelter, B = s.trustStart, rest = m.half * 2 - B, X = c.fig.fedExemption;
    const out = [
      { t: 'First death', h: 'The exemption amount goes into a trust', say: `${$(B)} moves into the trust and uses the first spouse’s exemption. ${s.marital > 0 ? `The other ${$(s.marital)} goes to the survivor or a marital trust, where no tax is due yet.` : 'The whole half fits under the exemption.'}`,
        fill: { a: [], b: [[rest, 'own']], t: [[B, 'heir']], h: [] }, flow: [{ from: 'a', to: 't', label: S(B), tone: 'heir', v: B }, ...(s.marital > 0 ? [{ from: 'a', to: 'b', label: S(s.marital), tone: 'own', v: s.marital }] : [])],
        meter: [['Moved across the line', B, 'heir'], ['Counted against the exemption', B, 'count'], null] },
      { t: 'The survivor', h: 'The survivor can still benefit from it', say: 'The trust can pay the survivor income, and principal for health, education, maintenance and support. The survivor can even be a trustee. Because those rights are limited, the trust isn’t part of the survivor’s estate.',
        fill: { a: [], b: [[rest, 'own']], t: [[B, 'heir']], h: [] }, flow: [{ from: 't', to: 'b', label: 'income and support', tone: 'heir', dash: 1 }],
        meter: [['Moved across the line', B, 'heir'], ['Counted against the exemption', B, 'count'], null] }
    ];
    if (IL(c) && s.ilOnly > 0) out.push({ t: 'Illinois', h: 'Illinois shelters only $4 million', say: `Fill the trust with the full federal amount and Illinois would collect ${$(m.ilFirstDeath)} at the first death. So the trust is usually split: ${$(s.small)} is sheltered from both taxes, and ${$(s.ilOnly)} takes an Illinois-only marital election. Illinois waits until the second death; the federal shelter still holds.`,
        fill: { a: [], b: [[rest, 'own']], t: [[s.small, 'heir', 'Both'], [s.ilOnly, 'heirgrow', 'Federal only']], h: [] }, meter: [['Sheltered from federal tax', B, 'heir'], ['Sheltered from Illinois tax', s.small, 'heir'], ['Illinois tax put off', m.ilFirstDeath]] });
    out.push(
      { t: 'Years pass', h: 'The trust grows outside both estates', say: `Over ${p.gap} years at ${pct(c.growth)}, the trust goes from ${$(B)} to ${$(s.trust)}. That ${$(s.trust - B)} of growth is never counted for federal estate tax. With portability alone, it would be.`,
        fill: { a: [], b: [[s.survivor, 'own']], t: [[B, 'heir'], [s.trust - B, 'heirgrow', 'Growth']], h: [] }, meter: [['Outside the federal estate', s.trust, 'heir'], ['Counted against the exemption', B, 'count'], null] },
      { t: 'Second death', h: 'The trust passes free of federal estate tax', say: `Only the survivor’s own ${$(s.survivor)} is in the federal estate. ${taxName(c)[0].toUpperCase() + taxName(c).slice(1)} comes to ${$(s.total)}, against ${$(m.port.total)} with portability alone.`,
        fill: { a: [], b: [[s.total, 'tax', 'Estate tax', s.st]], t: [], h: [[s.heirs, 'heir']] }, flow: [{ from: 't', to: 'h', label: S(s.trust), tone: 'heir', v: s.trust }, { from: 'b', to: 'h', label: 'the rest, after tax', tone: 'own', v: s.heirs - s.trust }],
        meter: [['Tax with portability alone', m.port.total, 'tax', m.port.st], ['Tax with the trust', s.total, 'tax', s.st], ['Saved by the trust', m.port.total - s.total]] },
      { t: 'The trade-off', risk: 1, h: 'The trust’s growth gets no second step-up', say: `Assets in the trust keep their value from the first death as cost basis. If the children sold everything at once, the tax on that growth would be about ${$(s.stepUpLost)}. Below the exemption, that can cost more than the trust saves. Above it, the estate tax is usually the bigger number.`,
        fill: { a: [], b: [], t: [], h: [[s.heirs - s.stepUpLost, 'heir'], [s.stepUpLost, 'tax', 'Gains tax if sold', stGain(c, s.trust - B)]] },
        meter: [['Estate tax saved', m.port.total - s.total, 'heir'], ['Capital gains tax if sold', s.stepUpLost, 'tax', stGain(c, s.trust - B)], ['Net difference', m.port.total - s.total - s.stepUpLost]] });
    return out;
  },
  rows: (m) => ({ head: ['At the second death', 'Portability alone', 'Credit shelter trust'], body: [['Taxed in the survivor’s estate', $(m.port.survivor), $(m.shelter.survivor)], ['In the trust, outside it', '$0', $(m.shelter.trust)], ['Illinois estate tax', $(m.port.st), $(m.shelter.st)], ['Federal estate tax', $(m.port.fed), $(m.shelter.fed)], ['To children', $(m.port.heirs), $(m.shelter.heirs)]] }),
  sum: (m) => ({ put: $(m.shelter.trustStart) + ' at the first death', moved: m.shelter.trust, counted: m.shelter.trustStart, saved: m.port.total - m.shelter.total, note: 'Compared with portability alone' }),
  keep: ['Income, and principal for health, education and support, for the survivor', 'Say over who inherits, set by the first spouse', 'Protection from the survivor’s creditors or a new marriage'],
  give: ['No second step-up in cost basis', 'A separate trust to run, with its own tax return', 'Trust income left inside hits the top bracket quickly'],
  who: ['Drafts the formula that splits the first estate', 'Files Forms 706 and 1041 and makes the elections', 'Holds growth assets in the trust, income assets outside it'],
  law: 'IRC §§2010, 2041(b)(1)(A); Illinois: 35 ILCS 405/2 and the Attorney General’s fact sheet'
},
{
  id: 'marital-trust', group: 'couple', name: 'Marital trust (QTIP)', short: 'Marital (QTIP) trust',
  title: 'Marital trust: <em>support a spouse, choose who’s next</em>',
  line: 'Also called a QTIP or “A” trust. No tax at the first death. The survivor gets all the income for life, and you decide who receives what’s left.',
  inputs: [money('estate', 'The couple’s estate', 10e6, 150e6, 1e6, 40e6), yrs('gap', 'Years between the two deaths', 1, 30, 10), rate('pay', 'Income paid to the survivor each year', .01, .06, .005, .03)],
  run(c, p) {
    const m = models.couple(c, { estate: p.estate, gap: p.gap, index: .025 });
    const end = grow(m.half, c.growth - p.pay, p.gap);
    let inc = 0; for (let y = 0; y < p.gap; y++) inc += grow(m.half, c.growth - p.pay, y) * p.pay;
    return { ...m, end, inc, put: m.noMarital.total, later: marginal(c.state) * end };
  },
  tanks: () => [{ id: 'a', side: 'L', name: 'First spouse', sub: 'half the estate' }, { id: 'q', side: 'L', name: 'Marital trust', sub: 'taxed at the second death' }, { id: 'b', side: 'L', name: 'Survivor', sub: 'all the income, for life' }, { id: 'h', side: 'R', name: 'Your children', sub: 'named by you' }],
  steps(m, c, p) {
    const over = Math.max(0, m.half - c.fig.fedExemption);
    const out = [
      { t: 'The question', h: 'Leave it to a spouse, or to your children?', say: `Leaving ${$(m.half)} outright means the survivor decides where it goes next, including to a new spouse. Skipping the survivor means tax now on anything over the exemption. A marital trust is the middle path.`,
        fill: { a: [[m.half, 'own']], q: [], b: [], h: [] }, meter: [['Estate tax now if it skips the spouse', m.put, 'tax', m.noMarital.st], ['Over the federal exemption', over, 'count'], null] },
      { t: 'First death', h: 'It moves into the trust with no tax due', say: `The executor elects QTIP treatment on Form 706, and the full marital deduction applies. The ${$(m.put)} that would have been due is put off, not erased.`,
        fill: { a: [], q: [[m.half, 'own']], b: [], h: [] }, flow: [{ from: 'a', to: 'q', label: S(m.half), tone: 'own', v: m.half }], meter: [['Estate tax now', 0, 'tax'], ['Estate tax put off', m.put, 'count'], null] },
      { t: 'For life', h: 'The survivor receives all the income', say: `Income has to be paid at least once a year, and nobody else can receive anything while the survivor is alive. At ${pct(p.pay)}, that’s about ${$(m.half * p.pay)} in the first year and ${$(m.inc)} over ${p.gap} years.`,
        fill: { a: [], q: [[m.end, 'own']], b: [[m.inc, 'back', 'Income paid']], h: [] }, flow: [{ from: 'q', to: 'b', label: 'all income, yearly', tone: 'back', v: m.inc, comb: p.gap }], meter: [['Income to the survivor', m.inc, 'back'], ['Left in the trust', m.end, 'count'], null] }
    ];
    if (IL(c)) out.push({ t: 'Illinois', h: 'Illinois allows its own election', say: 'An Illinois-only QTIP election lets a trust skip federal tax by using the exemption, while Illinois treats it as marital and waits. It closes the gap between the two exemptions, and has to be made on a timely Illinois return (Form 700).',
      fill: { a: [], q: [[m.end, 'own']], b: [[m.inc, 'back', 'Income paid']], h: [] }, meter: [['Federal exemption', c.fig.fedExemption, 'count'], ['Illinois exemption', c.fig.ilExemption, 'count'], ['The gap', c.fig.fedExemption - c.fig.ilExemption]] });
    out.push(
      { t: 'Second death', h: 'Taxed then, and it goes where you said', say: `The trust counts in the survivor’s estate. If that estate is already over its exemption, the tax on the trust is about ${$(m.later)}. The rest goes to the people you named, and the assets get a second step-up in basis.`,
        fill: { a: [], q: [[m.later, 'tax', 'Estate tax', stEstate(c, m.end)]], b: [], h: [[m.end - m.later, 'heir']] }, flow: [{ from: 'q', to: 'h', label: S(m.end - m.later), tone: 'heir', v: m.end - m.later }], meter: [['To your children', m.end - m.later, 'heir'], ['Estate tax, paid by the trust', m.later, 'tax', stEstate(c, m.end)], null] },
      { t: 'If it goes wrong', risk: 1, h: 'Small drafting errors can undo the election', say: 'The deferral depends on strict terms. If anyone but the spouse can receive a dollar during their life, or the income isn’t really theirs, the election fails and tax is due at the first death. The return has to be on time and complete, too.',
        fill: { a: [], q: [[m.half - m.put, 'own'], [m.put, 'tax', 'Tax now', m.noMarital.st]], b: [], h: [] }, flow: [{ from: 'a', to: 'q', label: '', tone: 'own', v: m.half }], meter: [['Estate tax now', m.put, 'tax', m.noMarital.st], ['Left in the trust', m.half - m.put, 'count'], ['Due nine months after the first death', m.put, 'bad']] });
    return out;
  },
  rows: (m, c, p) => ({ head: ['The first spouse’s half', 'Outright to the survivor', 'Marital trust'], body: [['Estate tax at the first death', '$0', '$0'], ['Income to the survivor', 'All of it', `All of it (${$(m.inc)} over ${p.gap} years)`], ['Who decides who’s next', 'The survivor', 'The first spouse'], ['Taxed at the second death', 'Yes', 'Yes'], ['Second step-up in basis', 'Yes', 'Yes']] }),
  sum: (m) => ({ put: $(m.half) + ' at the first death', moved: 0, counted: 0, saved: 0, text: 'Puts the tax off', note: `${S(m.put)} of tax put off to the second death` }),
  keep: ['Support for your spouse for life', 'Say over who inherits after them', 'A step-up in basis at both deaths'],
  give: ['The tax is delayed, not reduced', 'Income can’t be held back or shared while the survivor lives', 'The trust stays in the survivor’s taxable estate'],
  who: ['Drafts the trust to meet the QTIP rules', 'Makes the federal and Illinois elections on time', 'Invests for both income now and growth later'],
  law: 'IRC §§2056(b)(7), 2044; 35 ILCS 405/2(b-1); Illinois Attorney General fact sheet'
},

/* ============================ EVERYDAY MOVES ============================ */
{
  id: 'annual-gifts', group: 'simple', name: 'Annual gifts', short: 'Annual gifts and tuition',
  title: 'Annual gifts: <em>small checks, every year</em>',
  line: 'You can give a set amount to as many people as you like each year. It isn’t taxed and doesn’t touch your exemption. Tuition and medical bills paid directly have no limit.',
  inputs: [count('people', 'People you give to', 1, 20, 6), money('tuition', 'Tuition and medical bills paid directly, a year', 0, 300e3, 5e3, 60e3)],
  run: (c, p) => models.gifts(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'if you kept it all' }, { id: 'k', side: 'R', name: 'Family', sub: 'outright, in trust or a 529' }, { id: 's', side: 'R', name: 'Schools and doctors', sub: 'paid directly' }],
  steps(m, c, p) {
    const g = m.yearly - p.tuition, f = m.outside / Math.max(1, m.yearly), gG = g * f, tG = p.tuition * f, ex = c.fig.annualExclusion;
    return [
      { t: 'One year', h: `${$(ex)} per person, per giver`, say: `In ${c.year} ${c.married ? `a couple can give ${$(m.per)} to each person` : `you can give ${$(m.per)} to each person`}. To ${p.people} ${p.people === 1 ? 'person' : 'people'}, that’s ${$(g)} this year, with none of it counted.`,
        fill: { y: [[m.base, 'own', `Kept for ${c.years} years instead`]], k: [[g, 'heir']], s: [] }, flow: [{ from: 'y', to: 'k', label: `${S(g)} a year`, tone: 'heir' }], meter: [['Moved this year', g, 'heir'], ['Counted against the exemption', 0, 'count'], null] },
      { t: 'Pay bills directly', h: 'Tuition and medical bills don’t count at all', say: `Pay the school or hospital yourself and the gift doesn’t use the annual limit. ${p.tuition ? `Here that’s another ${$(p.tuition)} a year.` : ''} A 529 plan can also take five years of gifts at once.`,
        fill: { y: [[m.base, 'own', `Kept for ${c.years} years instead`]], k: [[g, 'heir']], s: [[p.tuition, 'heirgrow']] }, flow: [{ from: 'y', to: 's', label: `${S(p.tuition)} a year`, tone: 'heir', way: 'low' }], meter: [['Moved this year', m.yearly, 'heir'], ['Counted against the exemption', 0, 'count'], null] },
      { t: 'Years pass', h: `${c.years} years of small gifts add up`, say: `${$(m.given)} in gifts would have grown to ${$(m.outside)} in your estate at ${pct(c.growth)} a year. Given away as you go, none of it is there to be taxed.`,
        fill: { y: [], k: [[gG, 'heir']], s: [[tG, 'heirgrow', 'Value of bills paid']] }, meter: [['Out of the estate', m.outside, 'heir'], ['Counted against the exemption', 0, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'The check goes to the wrong place', say: `Hand tuition money to the student instead of the school and it becomes an ordinary gift. Over ${c.years} years, ${$(m.bad)} here would count against the annual limit and then your exemption. Gifts to a trust count too, unless the beneficiaries can withdraw them for a short time.`,
        fill: { y: [], k: [[gG, 'heir']], s: [[tG, 'count', 'Now uses exemption']] }, meter: [['Out of the estate', m.outside, 'heir'], ['Counted against the exemption', m.bad, 'count'], ['Extra exemption used', m.bad, 'bad']] }
    ];
  },
  rows: (m, c) => ({ head: [`Over ${c.years} years`, 'Keep it', 'Give as you go'], body: [['Given', '$0', $(m.given)], ['In your estate', $(m.base), '$0'], ['Estate tax on it', $(m.taxBase), '$0'], ['To family', $(m.heirsBase), $(m.heirsPlan)]] }),
  sum: (m) => ({ put: $(m.yearly) + ' a year', moved: m.outside, counted: 0, saved: m.saved }),
  keep: ['Full flexibility: start, stop or change it any year', 'Your whole lifetime exemption'],
  give: ['The money itself, for good', 'Gifts carry your cost basis with them', 'Outright gifts are the recipient’s to spend'],
  who: ['Sets up a trust if gifts shouldn’t be outright', 'Files a gift tax return when a couple splits gifts', 'Keeps a gift calendar and picks which assets to give'],
  law: 'IRC §§2503(b), 2503(e), 2513, 529(c)(2)'
},
{
  id: 'ilit', group: 'simple', name: 'Life insurance trust', short: 'Insurance trust (ILIT)',
  title: 'Life insurance trust: <em>cash when the bill arrives</em>',
  line: 'An irrevocable life insurance trust (ILIT) owns the policy, so the death benefit isn’t in your estate. Heirs get cash to cover the tax without selling a business or property.',
  inputs: [money('benefit', 'Death benefit', 1e6, 30e6, 5e5, 5e6), money('premium', 'Yearly premium (example)', 10e3, 500e3, 5e3, 60e3), count('people', 'Beneficiaries of the trust', 1, 15, 4)],
  run: (c, p) => models.ilit(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'Your estate', sub: 'business, property, savings' }, { id: 't', side: 'R', name: 'Insurance trust', sub: 'owns the policy' }, { id: 'h', side: 'R', name: 'Heirs', sub: 'free of estate tax' }],
  steps(m, c, p) {
    return [
      { t: 'If you own it', h: 'A policy you own is taxed like everything else', say: `A ${$(p.benefit)} policy in your own name adds ${$(p.benefit)} to your estate. At the top rate, about ${$(m.taxBase)} of it goes to estate tax.`,
        fill: { y: [[p.benefit - m.taxBase, 'heir', 'To heirs'], [m.taxBase, 'tax', 'Estate tax', stEstate(c, p.benefit)]], t: [], h: [] }, meter: [['Death benefit', p.benefit, 'own'], ['Estate tax on it', m.taxBase, 'tax', stEstate(c, p.benefit)], null] },
      { t: 'The trust buys it', h: 'So the trust owns it from day one', say: 'The trustee applies for the policy, owns it, and is the beneficiary. You never hold any rights in it, so there’s nothing to bring back into your estate.',
        fill: { y: [], t: [[p.benefit, 'skip', 'Policy, paid at death']], h: [] }, meter: [['Death benefit outside your estate', p.benefit, 'heir'], ['Exemption used so far', 0, 'count'], null] },
      { t: 'Pay premiums', h: 'Your gifts to the trust pay the premiums', say: `Beneficiaries get a letter, called a Crummey notice, giving them a short window to withdraw each gift. That lets it qualify for the annual limit. With ${p.people} beneficiaries you have room for ${$(m.room)} a year; the premium is ${$(p.premium)}${m.gift > 0 ? `, so ${$(m.gift)} counts over ${c.years} years` : ', so nothing counts'}.`,
        fill: { y: [], t: [[p.benefit, 'skip', 'Policy, paid at death']], h: [] }, flow: [{ from: 'y', to: 't', label: `${S(p.premium)} a year`, tone: 'heir', tick: c.years }], meter: [['Room under the annual limit', m.room, 'count'], ['Yearly premium', p.premium, 'heir'], null] },
      { t: 'The benefit', h: `${$(p.benefit)} arrives, free of income and estate tax`, say: 'The trust can pay heirs directly. It can also lend cash to the estate or buy assets from it, so the family can pay the tax bill, due nine months after death, without a forced sale.',
        fill: { y: [], t: [], h: [[p.benefit, 'heir']] }, flow: [{ from: 't', to: 'h', label: S(p.benefit), tone: 'heir', v: p.benefit }, { from: 't', to: 'y', label: 'loan or purchase for cash', tone: 'back', dash: 1 }], meter: [['Outside the estate', p.benefit, 'heir'], ['Counted against the exemption', m.gift, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'Move an old policy in, and three years matter', say: 'If you transfer a policy you already own and die within three years, the full death benefit comes back into your estate. Having the trust buy a new policy avoids the wait. Skipped notices or premiums paid from the wrong account cause trouble too.',
        fill: { y: [[p.benefit - m.taxBase, 'heir', 'To heirs'], [m.taxBase, 'tax', 'Estate tax', stEstate(c, p.benefit)]], t: [], h: [] }, flow: [{ from: 't', to: 'y', label: 'back in the estate', tone: 'back', v: p.benefit }], meter: [['Back in the estate', p.benefit, 'own'], ['Estate tax on it', m.taxBase, 'tax', stEstate(c, p.benefit)], ['Lost', m.taxBase, 'bad']] }
    ];
  },
  rows: (m, c, p) => ({ head: ['At death', 'You own the policy', 'The trust owns it'], body: [['Death benefit', $(p.benefit), $(p.benefit)], ['In your taxable estate', $(p.benefit), '$0'], ['Estate tax on it', $(m.taxBase), $(m.taxPlan)], ['To heirs', $(m.heirsBase), $(p.benefit - m.taxPlan)], [`Premiums paid over ${c.years} years`, $(m.paid), $(m.paid)]] }),
  sum: (m, c, p) => ({ put: $(p.premium) + ' a year', moved: p.benefit, counted: m.gift, saved: m.saved }),
  keep: ['Cash for heirs at the moment it’s due', 'The business or property, unsold', 'Choice over how the trust pays out'],
  give: ['Access to the policy’s cash value', 'The right to change beneficiaries', 'Simplicity: yearly notices and a separate account'],
  who: ['Drafts the trust and withdrawal notices', 'Checks gift tax reporting and GST allocation', 'Tracks premiums and reviews the policy each year'],
  law: 'IRC §§2042, 2035; Crummey v. Commissioner (9th Cir. 1968)'
},

/* ============================ DISCOUNTS ============================ */
{
  id: 'flp', group: 'discount', name: 'Family limited partnership', short: 'Family partnership (FLP)',
  title: 'Family limited partnership: <em>share the value, keep the wheel</em>',
  line: 'Put investments, property or a business into one family entity. You run it. You give limited units to family, which count for less than the assets behind them.',
  inputs: [money('assets', 'Assets in the partnership', 2e6, 50e6, 5e5, 10e6), rate('share', 'Limited units you give away', .1, .99, .01, .8), rate('discount', 'Appraised discount', .1, .4, .01, .3)],
  run: (c, p) => models.flp(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'general partner, 1%' }, { id: 'f', side: 'L', name: 'Family partnership', sub: 'holds the assets' }, { id: 't', side: 'R', name: 'Children’s trust', sub: 'limited units, no vote' }],
  steps(m, c, p) {
    const left = p.assets - m.moved, f = grow(1, c.growth, c.years);
    return [
      { t: 'Form it', h: `${$(p.assets)} goes into one family entity`, say: 'You contribute investments, real estate or business interests to a limited partnership or LLC. In return you get two kinds of ownership: a small general interest that controls, and limited units that hold most of the value.',
        fill: { y: [], f: [[p.assets, 'own']], t: [] }, flow: [{ from: 'y', to: 'f', label: S(p.assets), tone: 'own', v: p.assets }], meter: [['Assets in the partnership', p.assets, 'own'], ['Moved across the line', 0, 'heir'], null] },
      { t: 'Keep control', h: 'A 1% general interest makes the decisions', say: `As general partner you choose the investments and decide when to distribute. Limited partners can’t vote you out or force a sale. It has to be a real business, with its own accounts, records and a purpose beyond saving tax.`,
        fill: { y: [[m.gp, 'own']], f: [[p.assets - m.gp, 'own']], t: [] }, flow: [{ from: 'f', to: 'y', label: '', tone: 'own', v: m.gp }, { from: 'y', to: 'f', label: 'control', tone: 'own', dash: 1 }, { from: 'f', to: 'y', label: 'share of distributions', tone: 'back', dash: 1 }], meter: [['Share you control', p.assets, 'own'], ['Your general interest', m.gp, 'count'], null] },
      { t: 'Give units', h: `You give ${pct(p.share, 0)} of the partnership as limited units`, say: `The units go to your children or a trust for them. Behind those units sit ${$(m.moved)} of real assets. You still run all of it.`,
        fill: { y: [[m.gp, 'own']], f: [[left - m.gp, 'own']], t: [[m.moved, 'heir']] }, flow: [{ from: 'f', to: 't', label: `units worth ${S(m.moved)}`, tone: 'heir', v: m.moved }], meter: [['Moved across the line', m.moved, 'heir'], ['Exemption used at full value', m.moved, 'count'], null] },
      { t: 'The discount', h: `The IRS counts ${$(m.gift)}, not ${$(m.moved)}`, say: `Nobody would pay full price for units they can’t control or easily sell. An independent appraiser sets a discount for that. At ${pct(p.discount, 0)}, ${$(m.hidden)} of value moves without using any exemption.`,
        fill: { y: [[m.gp, 'own']], f: [[left - m.gp, 'own']], t: [[m.gift, 'heir', 'Uses exemption'], [m.hidden, 'skip', 'No exemption used']] }, meter: [['Moved across the line', m.moved, 'heir'], ['Counted against your exemption', m.gift, 'count'], ['Moved without using exemption', m.hidden]] },
      { t: 'Years pass', h: 'The growth belongs to the next generation', say: `After ${c.years} years at ${pct(c.growth)}, the units’ share is worth ${$(m.outside)}, all outside your estate. You’ve used ${$(m.gift)} of exemption, fixed on the day of the gift.`,
        fill: { y: [[m.gp * f, 'own']], f: [[(left - m.gp) * f, 'own']], t: [[m.moved, 'heir'], [m.outside - m.moved, 'heirgrow', 'Growth']] }, meter: [['Outside your estate', m.outside, 'heir'], ['Counted against your exemption', m.gift, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'The whole partnership comes back', say: `In Estate of Fields (Fifth Circuit, June 2026), about $17 million went into a family partnership shortly before death. The court taxed the full value and rejected the non-tax reasons. If that happened here, ${$(m.base)} would be back in your estate.`,
        fill: { y: [], f: [[m.base, 'own', 'Taxed at full value']], t: [] }, flow: [{ from: 't', to: 'f', label: 'back in the estate', tone: 'back', v: m.outside }], meter: [['Back in your estate', m.base, 'own'], ['Outside your estate', 0, 'heir'], ['Estate tax avoided', 0, 'bad']] }
    ];
  },
  rows: (m, c, p) => ({ head: [`After ${c.years} years`, 'Own it yourself', 'Family partnership'], body: [['In your taxable estate', $(m.base), $(m.inside)], ['Outside it', '$0', $(m.outside)], ['Exemption used', '$0', $(m.gift)], ['Estate tax', $(m.taxBase), $(m.taxPlan)], ['To family', $(m.heirsBase), $(m.heirsPlan)]] }),
  extra: () => ({ title: 'What courts look for', items: ['A real reason beyond tax, such as running property together or protecting it from creditors, written down at the time', 'Formed and funded while you’re healthy, well before any gifts', 'Enough assets left outside to live on', 'No personal bills paid from the partnership', 'Distributions to every partner in proportion', 'A qualified appraisal attached to the gift tax return'] }),
  sum: (m, c, p) => ({ put: $(p.assets), moved: m.outside, counted: m.gift, saved: m.saved }),
  keep: ['Investment and distribution decisions', 'Your share of any distributions', 'One place to manage family assets'],
  give: ['Economic ownership of the units you give', 'A step-up in basis on those units', 'Simplicity: yearly returns, records and appraisals'],
  who: ['Forms the entity and drafts the gift with a defined value', 'Files Forms 1065 and 709 and works with the appraiser', 'Manages the pooled portfolio and keeps living money outside it'],
  law: 'IRC §§2036, 2701–2704; Estate of Fields v. Commissioner (5th Cir. June 8, 2026); Estate of Strangi (5th Cir. 2005)'
},
{
  id: 'qprt', group: 'discount', name: 'Home trust (QPRT)', short: 'Home trust (QPRT)',
  title: 'Home trust: <em>give the house, keep living in it</em>',
  line: 'A qualified personal residence trust (QPRT) passes a home to your children after a set number of years. Because they have to wait, the gift counts for much less than the house is worth.',
  inputs: [money('home', 'Home value', 5e5, 15e6, 1e5, 3e6), yrs('term', 'Years you keep living there', 3, 20, 10), rate('growth', 'Home price growth', 0, .07, .005, .04), rate('rent', 'Rent afterward, share of home value', .02, .07, .005, .04)],
  run: (c, p) => models.qprt(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'live in the home' }, { id: 'q', side: 'R', name: 'Residence trust', sub: 'holds the home' }, { id: 'h', side: 'R', name: 'Children', sub: 'or a trust for them' }],
  steps(m, c, p) {
    return [
      { t: 'Transfer the home', h: 'Your home goes into the trust', say: `You keep the right to live there for ${p.term} years, rent-free. It can be your main home or a vacation home.`,
        fill: { y: [], q: [[p.home, 'heir']], h: [] }, flow: [{ from: 'y', to: 'q', label: `home, ${S(p.home)}`, tone: 'heir', v: p.home }, { from: 'q', to: 'y', label: `${p.term} years of use`, tone: 'back', dash: 1 }], meter: [['Moved across the line', p.home, 'heir'], ['Exemption used at full value', p.home, 'count'], null] },
      { t: 'Measure the gift', h: `The IRS counts ${$(m.gift)}`, say: `A house your children can’t have for ${p.term} years is worth less today. At the current ${pct(c.rates.r7520)} IRS rate, the gift is ${pct(m.gift / p.home, 0)} of the home’s value. Higher rates make this gift smaller.`,
        fill: { y: [], q: [[m.gift, 'heir', 'Uses exemption'], [p.home - m.gift, 'skip', 'No exemption used']], h: [] }, meter: [['Moved across the line', p.home, 'heir'], ['Counted against your exemption', m.gift, 'count'], ['Moved without using exemption', p.home - m.gift]] },
      { t: 'The term ends', h: `In ${p.term} years the home is theirs`, say: `At ${pct(p.growth)} a year it’s worth ${$(m.end)}. The gift stays fixed at ${$(m.gift)}, and the growth was never counted.`,
        fill: { y: [], q: [], h: [[p.home, 'heir'], [m.end - p.home, 'heirgrow', 'Growth']] }, flow: [{ from: 'q', to: 'h', label: S(m.end), tone: 'heir', v: m.end }], meter: [['Outside your estate', m.end, 'heir'], ['Counted against your exemption', m.gift, 'count'], null] },
      { t: 'Rent it back', h: 'Stay on, and pay your children rent', say: m.after > 0 ? `Fair rent isn’t a gift. At ${pct(p.rent)} of the home’s value, ${$(m.rentPaid)} of rent leaves your estate over the next ${m.after} years, on top of the house.` : `The term runs past the ${c.years}-year horizon in this example, so no rent is shown. Afterward you would pay fair rent to stay.`,
        fill: { y: [], q: [], h: [[m.final, 'heir', 'Home'], [m.rent, 'heirgrow', 'Rent, invested']] }, flow: m.rent > 0 ? [{ from: 'y', to: 'h', label: 'fair market rent', tone: 'heir', v: m.rent, comb: m.after }] : [], meter: [['Outside your estate', m.outside, 'heir'], ['Counted against your exemption', m.gift, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: `If you die within ${p.term} years, it comes back`, say: `The home returns to your estate at its value that day, as if the trust never happened. You’re out the legal costs, and no exemption is lost. A shorter term lowers that risk but makes the gift bigger. Paying too little rent afterward can also bring the house back.`,
        fill: { y: [[m.end, 'own', 'Taxed at full value']], q: [], h: [] }, flow: [{ from: 'q', to: 'y', label: 'back in the estate', tone: 'back', v: m.end }], meter: [['Back in your estate', m.end, 'own'], ['Outside your estate', 0, 'heir'], ['Estate tax avoided', 0, 'bad']] }
    ];
  },
  rows: (m, c) => ({ head: [`After ${c.years} years`, 'Keep the home', 'Home trust'], body: [['Home and rent in your estate', $(m.base), '$0'], ['Outside it', '$0', $(m.outside)], ['Exemption used', '$0', $(m.gift)], ['Estate tax', $(m.taxBase), $(m.taxPlan)], ['To children', $(m.heirsBase), $(m.heirsPlan)]] }),
  sum: (m, c, p) => ({ put: $(p.home) + ' home', moved: m.outside, counted: m.gift, saved: m.saved }),
  keep: ['Your home, rent-free, for the whole term', 'The option to rent it back for life'],
  give: ['Ownership of the house once the term ends', 'A step-up in basis: children take your cost', 'An easy sale: proceeds must buy another home or become an annuity'],
  who: ['Drafts the trust and the later lease', 'Reports the gift and the rent', 'Plans cash flow for rent after the term'],
  law: 'IRC §2702(a)(3)(A); Treas. Reg. §25.2702-5. Uses the term-only factor; a retained reversion lowers the gift further'
},

/* ============================ FREEZES ============================ */
{
  id: 'grat', group: 'freeze', name: 'GRAT', short: 'GRAT',
  title: 'GRAT: <em>keep the value, pass on the growth</em>',
  line: 'A grantor retained annuity trust pays you back everything you put in, plus the IRS rate. Any growth above that rate goes to your heirs, and almost none of it counts as a gift.',
  inputs: [money('assets', 'Stock put in the trust', 1e6, 50e6, 5e5, 10e6), yrs('term', 'Length of the trust', 2, 10, 3), rate('growth', 'Growth of that stock', 0, .25, .005, .10)],
  run: (c, p) => models.grat(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'get the annuity' }, { id: 'g', side: 'R', name: 'GRAT', sub: 'holds the stock' }, { id: 'h', side: 'R', name: 'Heirs', sub: 'or a trust for them' }],
  steps(m, c, p) {
    const top = m.rows[0].open, back = m.paid;
    return [
      { t: 'Fund it', h: `You put ${$(p.assets)} of stock in the trust`, say: 'The best candidates are assets that might jump: company stock, a business before a sale, a concentrated position. If they don’t grow, you get them back.',
        fill: { y: [], g: [[p.assets, 'own']], h: [] }, flow: [{ from: 'y', to: 'g', label: S(p.assets), tone: 'own', v: p.assets }], meter: [['Put in the trust', p.assets, 'own'], ['Exemption used at full value', p.assets, 'count'], null] },
      { t: 'Set the annuity', h: 'The payments back to you cancel the gift', say: `The trust owes you ${$(m.ann)} a year for ${p.term} years. At this month’s ${pct(c.rates.r7520)} IRS rate, those payments are worth the full ${$(p.assets)} today. So the gift is close to zero.`,
        fill: { y: [], g: [[p.assets, 'own', 'Owed back to you']], h: [] }, flow: [{ from: 'g', to: 'y', label: `${S(m.ann)} a year`, tone: 'back', dash: 1 }], meter: [['Value of payments owed to you', p.assets, 'back'], ['Counted as a gift', 0, 'count'], null] },
      { t: 'Get paid back', h: `Over ${p.term} years, your stock comes home`, say: `The stock grows ${pct(p.growth)} a year inside the trust while ${$(back)} in payments returns to you. ${m.rem > 0 ? `Whatever beat the ${pct(c.rates.r7520)} hurdle is left behind: ${$(m.rem)}.` : `It didn’t beat the ${pct(c.rates.r7520)} hurdle, so nothing is left behind.`}`,
        fill: { y: [[back, 'back', 'Paid back']], g: [[m.rem, 'heir', 'Left over']], h: [] }, flow: [{ from: 'g', to: 'y', label: `${p.term} payments, ${S(back)}`, tone: 'back', v: back, comb: p.term }], meter: [['Paid back to you', back, 'back'], ['Left in the trust', m.rem, 'heir'], null] },
      { t: 'Pass it on', h: m.rem > 0 ? `${$(m.rem)} passes with no gift tax` : 'Nothing passes, and nothing is lost', say: m.rem > 0 ? `It can stay in trust and keep growing. By year ${c.years} it’s about ${$(m.outside)}. Many families roll each payment into a new short GRAT, to catch good years and ignore bad ones.` : `You have your stock back and you’re out the legal costs. Raise the growth rate above ${pct(c.rates.r7520)} to see the trust work.`,
        fill: { y: [[back, 'back', 'Paid back']], g: [], h: [[m.rem, 'heir'], [m.outside - m.rem, 'heirgrow', 'Later growth']] }, flow: m.rem > 0 ? [{ from: 'g', to: 'h', label: S(m.rem), tone: 'heir', v: m.outside }] : [], meter: [['Outside your estate', m.outside, 'heir'], ['Counted against your exemption', 0, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'Die during the term, and it unwinds', say: `Most or all of the trust returns to your estate, so many families keep terms short. Payments have to be made in cash or assets. The IRS is challenging notes: in a pending case, Elcan v. Commissioner, it says paying the annuity with notes spoils the whole trust.`,
        fill: { y: [[p.assets, 'own', 'Back in your estate']], g: [], h: [] }, flow: [{ from: 'g', to: 'y', label: 'back in the estate', tone: 'back', v: p.assets }], meter: [['Back in your estate', p.assets, 'own'], ['Outside your estate', 0, 'heir'], ['Exemption lost', 0]] }
    ];
  },
  rows: (m, c, p) => ({ head: ['Trust year', 'Value after growth', 'Paid to you', 'Left in trust'], body: m.rows.map(r => [`${r.y}`, $(r.open), $(r.pay), $(r.left)]) }),
  sum: (m, c, p) => ({ put: $(p.assets), moved: m.outside, counted: 0, saved: m.saved }),
  keep: ['The original value, plus the IRS rate', 'Almost all of your exemption', 'A right to swap assets, if the trust allows it'],
  give: ['Only growth above the IRS rate', 'A step-up in basis on what passes', 'A clean way to skip to grandchildren: GST rules don’t fit well'],
  who: ['Drafts the trust and the annuity formula', 'Files the gift tax return; trust income stays on yours', 'Picks the assets, values them and makes each payment on time'],
  law: 'IRC §2702; Treas. Reg. §25.2702-3; Walton v. Commissioner (Tax Court, 2000); Elcan v. Commissioner, No. 3405-25 (pending)'
},
{
  id: 'idgt', group: 'freeze', name: 'Sale to a grantor trust', short: 'Sale to a trust (IDGT)',
  title: 'Sale to a grantor trust: <em>trade growth for a note</em>',
  line: 'You sell an asset to a trust for your family and take back a note at the IRS’s minimum rate. No gain is taxed on the sale. Everything the asset earns above the interest belongs to your heirs.',
  inputs: [money('sale', 'Asset sold to the trust', 1e6, 50e6, 5e5, 10e6), rate('seed', 'Starting gift, share of the sale', .05, .2, .01, .1), yrs('term', 'Length of the note', 4, 9, 9), rate('growth', 'Growth of the asset', 0, .15, .005, .08)],
  run: (c, p) => models.idgt(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'hold the note' }, { id: 't', side: 'R', name: 'Grantor trust', sub: 'for your family' }],
  steps(m, c, p) {
    const tot = m.seed + p.sale;
    return [
      { t: 'Seed the trust', h: `Start with a gift of ${$(m.seed)}`, say: `Advisers often use about 10% of the planned sale, so the trust can stand behind its debt. For income tax the trust is still “you.” For estate tax it isn’t.`,
        fill: { y: [[p.sale, 'own']], t: [[m.seed, 'heir']] }, flow: [{ from: 'y', to: 't', label: `gift ${S(m.seed)}`, tone: 'heir', v: m.seed }], meter: [['Moved across the line', m.seed, 'heir'], ['Counted against your exemption', m.seed, 'count'], null] },
      { t: 'Sell for a note', h: 'Sell the asset, take back a note', say: `The trust owes you ${$(p.sale)} and pays ${pct(m.rate, 2)} interest, this month’s IRS mid-term rate. It’s a sale at fair value, so it isn’t a gift. And because the trust is “you” for income tax, no capital gain is due.`,
        fill: { y: [[p.sale, 'note', 'Note']], t: [[m.seed, 'heir'], [p.sale, 'skip', 'Owed to you']] }, flow: [{ from: 'y', to: 't', label: `asset ${S(p.sale)}`, tone: 'heir', v: p.sale }, { from: 't', to: 'y', label: `note at ${pct(m.rate, 2)}`, tone: 'back', v: p.sale, fresh: 1 }], meter: [['Asset now in the trust', tot, 'heir'], ['Counted against your exemption', m.seed, 'count'], null] },
      { t: 'You pay its tax', h: 'You pay the trust’s income tax', say: `It comes out of your estate, and the IRS doesn’t treat it as a gift. Over ${c.years} years that’s about ${$(m.burn)}, while the trust grows as if it were tax-free.`,
        fill: { y: [[p.sale, 'note', 'Note']], t: [[m.seed, 'heir'], [p.sale, 'skip', 'Owed to you']] }, flow: [{ from: 't', to: 'y', label: `${S(m.interest)} interest a year`, tone: 'back', tick: p.term }], meter: [['Interest to you each year', m.interest, 'back'], ['Tax you pay for the trust, in total', m.burn, 'heir'], null] },
      { t: 'Repay the note', h: `Year ${p.term}: the note is paid, the growth stays`, say: m.atNote > 0 ? `The trust returns your ${$(p.sale)} and keeps ${$(m.atNote)}. Your estate is frozen near what you sold for.` : 'The asset didn’t earn enough to cover the note, so the trust has nothing left. You’re repaid with what’s there, and the starting gift is lost.',
        fill: { y: [[p.sale, 'back', 'Repaid']], t: [[Math.max(0, m.atNote), 'heir']] }, flow: [{ from: 't', to: 'y', label: `${S(p.sale)} repaid`, tone: 'back', v: p.sale }], meter: [['Left in the trust', Math.max(0, m.atNote), 'heir'], ['Counted against your exemption', m.seed, 'count'], null] },
      { t: 'Years pass', h: `By year ${c.years}, ${$(m.outside)} is outside your estate`, say: `You used ${$(m.seed)} of exemption. Selling discounted partnership units instead of the asset itself would widen the gap further.`,
        fill: { y: [[Math.max(0, m.inside), 'own']], t: [[Math.max(0, m.atNote), 'heir'], [Math.max(0, m.outside - m.atNote), 'heirgrow', 'Later growth']] }, meter: [['Outside your estate', m.outside, 'heir'], ['Counted against your exemption', m.seed, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'The IRS says the asset was worth more', say: `If the asset is revalued 25% higher, ${$(m.reval)} becomes a gift you didn’t plan. A clause that sets the sale by dollar value, with a solid appraisal, limits that. If you die with the note unpaid, its balance is in your estate, and the trust’s assets get no step-up in basis.`,
        fill: { y: [[p.sale, 'note', 'Note']], t: [[m.seed, 'heir'], [m.reval, 'count', 'Extra gift'], [p.sale, 'skip', 'Owed to you']] }, meter: [['Planned gift', m.seed, 'count'], ['Extra gift after revaluation', m.reval, 'count'], ['Extra exemption used', m.reval, 'bad']] }
    ];
  },
  rows: (m, c) => ({ head: [`After ${c.years} years`, 'Keep the asset', 'Sell to the trust'], body: [['In your taxable estate', $(m.base), $(m.inside)], ['Outside it', '$0', $(m.outside)], ['Exemption used', '$0', $(m.gift)], ['Estate tax', $(m.taxBase), $(m.taxPlan)], ['To family', $(m.heirsBase), $(m.heirsPlan)]] }),
  sum: (m, c, p) => ({ put: $(m.seed + p.sale), moved: m.outside, counted: m.seed, saved: m.saved }),
  keep: ['Interest, then your principal back', 'Most of your exemption', 'A right to swap assets, if the trust allows it'],
  give: ['Growth above the IRS rate', 'A step-up in basis on the trust’s assets', 'Cash each year to pay the trust’s income tax'],
  who: ['Drafts the trust, note and sale agreement', 'Reports the gift and the trust’s income on your return', 'Plans which asset to sell and how the trust will pay interest'],
  law: 'Rev. Rul. 85-13; Rev. Rul. 2004-64; Rev. Rul. 2023-2; IRC §§671–679, 7872'
},
{
  id: 'family-loan', group: 'freeze', name: 'Family loan', short: 'Family loan',
  title: 'Family loan: <em>the simplest freeze</em>',
  line: 'Lend money to a child or a family trust at the IRS’s minimum rate. If they invest it and earn more, the difference is theirs. No gift, and no exemption used.',
  inputs: [money('loan', 'Amount of the loan', 2e5, 20e6, 1e5, 5e6), yrs('term', 'Length of the loan', 2, 20, 9), rate('growth', 'What the money earns', 0, .12, .005, .08)],
  run: (c, p) => models.loan(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'the lender' }, { id: 't', side: 'R', name: 'Child or trust', sub: 'the borrower' }],
  steps(m, c, p) {
    const name = p.term > 9 ? 'long-term' : p.term > 3 ? 'mid-term' : 'short-term';
    return [
      { t: 'Lend it', h: `You lend ${$(p.loan)} at ${pct(m.rate, 2)}`, say: `That’s this month’s IRS ${name} rate, the least you can charge without part of the loan becoming a gift. Put it in writing, with a payment schedule.`,
        fill: { y: [[p.loan, 'note', 'Owed to you']], t: [[p.loan, 'skip', 'Borrowed']] }, flow: [{ from: 'y', to: 't', label: `loan ${S(p.loan)}`, tone: 'own', v: p.loan }], meter: [['Lent', p.loan, 'own'], ['Counted against your exemption', 0, 'count'], null] },
      { t: 'Collect interest', h: `They pay you ${$(m.interest)} a year`, say: 'The money is invested, or buys a home or a business. Only what it earns above the interest builds up on their side.',
        fill: { y: [[p.loan, 'note', 'Owed to you']], t: [[p.loan, 'skip', 'Borrowed']] }, flow: [{ from: 't', to: 'y', label: `${S(m.interest)} a year`, tone: 'back', tick: p.term }], meter: [['What the money earns in a year', p.loan * p.growth, 'heir'], ['Interest they pay you', m.interest, 'back'], null] },
      { t: 'Get repaid', h: `Year ${p.term}: you’re repaid, they keep the rest`, say: m.spread > 0 ? `${$(m.spread)} has moved to the next generation without a gift.` : 'The investment earned less than the interest, so there was nothing left to keep, and the borrower has to cover the gap.',
        fill: { y: [[p.loan, 'back', 'Repaid']], t: [[Math.max(0, m.spread), 'heir']] }, flow: [{ from: 't', to: 'y', label: `${S(p.loan)} repaid`, tone: 'back', v: p.loan }], meter: [['Kept by your family', Math.max(0, m.spread), 'heir'], ['Counted against your exemption', 0, 'count'], [`Estate tax avoided by year ${Math.max(c.years, p.term)}`, m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'A loan nobody repays looks like a gift', say: `Without a signed note, real payments and a borrower who could repay, the IRS can call the whole ${$(p.loan)} a gift. In Estate of Spenlinhauer (Tax Court, December 2025), a transfer for a note with no real debt behind it was pulled back into the estate.`,
        fill: { y: [], t: [[p.loan, 'count', 'Treated as a gift']] }, meter: [['Treated as a gift', p.loan, 'count'], ['Planned gift', 0, 'count'], ['Extra exemption used', p.loan, 'bad']] }
    ];
  },
  rows: (m, c) => ({ head: [`After ${c.years} years`, 'Invest it yourself', 'Lend it'], body: [['In your taxable estate', $(m.base), $(m.inside)], ['Outside it', '$0', $(m.outside)], ['Exemption used', '$0', '$0'], ['Estate tax', $(m.taxBase), $(m.taxPlan)], ['To family', $(m.heirsBase), $(m.heirsPlan)]] }),
  sum: (m, c, p) => ({ put: $(p.loan) + ' loan', moved: m.outside, counted: 0, saved: m.saved }),
  keep: ['Your principal, and interest every year', 'Your whole exemption', 'The option to forgive part of it later as a gift'],
  give: ['Growth above the IRS rate', 'Use of the money until it’s repaid'],
  who: ['Writes the note and any security agreement', 'Reports the interest you receive', 'Sets a rate, a schedule and a way to pay it'],
  law: 'IRC §7872; Estate of Spenlinhauer v. Commissioner, T.C. Memo. 2025-134'
},

/* ============================ USE THE EXEMPTION ============================ */
{
  id: 'slat', group: 'exempt', name: 'SLAT', short: 'Spousal trust (SLAT)',
  title: 'SLAT: <em>give it away, keep a door open</em>',
  line: 'A spousal lifetime access trust uses your exemption now, for a trust your spouse can draw on. The money and its growth leave both estates, while your household keeps some access.',
  inputs: [money('gift', 'Gift to the trust', 1e6, 15e6, 5e5, 10e6)],
  run: (c, p) => models.slat(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'make the gift' }, { id: 's', side: 'L', name: 'Your spouse', sub: 'can receive from it' }, { id: 't', side: 'R', name: 'SLAT', sub: 'outside both estates' }, { id: 'h', side: 'R', name: 'Children', sub: 'receive what’s left' }],
  steps(m, c, p) {
    return [
      { t: 'Make the gift', h: `${$(p.gift)} goes into the trust`, say: `It uses ${$(p.gift)} of your ${$(c.fig.fedExemption)} exemption${m.room > 0 ? `, leaving ${$(m.room)}` : ''}. From here on, nothing the trust earns counts again.`,
        fill: { y: [], s: [], t: [[p.gift, 'heir']], h: [] }, flow: [{ from: 'y', to: 't', label: S(p.gift), tone: 'heir', v: p.gift }], meter: [['Moved across the line', p.gift, 'heir'], ['Counted against your exemption', p.gift, 'count'], null] },
      { t: 'Keep a door open', h: 'Your spouse can receive from the trust', say: 'The trustee can pay for your spouse’s health, education, maintenance and support, or more with an independent trustee. Money paid out comes back into your household, so it’s best treated as a reserve.',
        fill: { y: [], s: [], t: [[p.gift, 'heir']], h: [] }, flow: [{ from: 't', to: 's', label: 'if it’s ever wanted', tone: 'back', dash: 1 }], meter: [['Moved across the line', p.gift, 'heir'], ['Counted against your exemption', p.gift, 'count'], null] },
      { t: 'Years pass', h: 'It grows outside both estates', say: `After ${c.years} years at ${pct(c.growth)}, the trust holds ${$(m.outside)}. You paid its income tax along the way, about ${$(m.burn)}, which shrank your estate without being a gift.`,
        fill: { y: [], s: [], t: [[p.gift, 'heir'], [m.outside - p.gift, 'heirgrow', 'Growth']], h: [] }, meter: [['Outside both estates', m.outside, 'heir'], ['Counted against your exemption', p.gift, 'count'], null] },
      { t: 'Pass it on', h: 'What’s left goes to your children', say: `It can stay in trust for them, protected from divorce and creditors. Keeping the same money would have meant about ${$(m.taxBase)} of ${taxName(c)}.`,
        fill: { y: [], s: [], t: [], h: [[p.gift, 'heir'], [m.outside - p.gift, 'heirgrow', 'Growth']] }, flow: [{ from: 't', to: 'h', label: S(m.outside), tone: 'heir', v: m.outside }], meter: [['To your children', m.outside, 'heir'], ['Counted against your exemption', p.gift, 'count'], ['Estate tax avoided', m.saved]] },
      { t: 'If it goes wrong', risk: 1, h: 'Two ways to lose it', say: `The door closes if your spouse dies first or you divorce. And if you each set up a matching trust for the other, the IRS can treat both as if you’d kept your own, putting ${$(m.outside)} back in your estates. Different terms, trustees, assets and timing help keep them separate.`,
        fill: { y: [[m.outside, 'own', 'Taxed']], s: [], t: [], h: [] }, flow: [{ from: 't', to: 'y', label: 'matching trusts undone', tone: 'back', v: m.outside }], meter: [['Back in your estates', m.outside, 'own'], ['Outside both estates', 0, 'heir'], ['Estate tax avoided', 0, 'bad']] }
    ];
  },
  rows: (m, c, p) => ({ head: [`After ${c.years} years`, 'Keep it', 'SLAT'], body: [['In your taxable estate', $(m.base), `${$(m.inside)} (tax you paid for the trust)`], ['Outside it', '$0', $(m.outside)], ['Exemption used', '$0', $(p.gift)], ['Estate tax', $(m.taxBase), $(m.taxPlan)], ['To family', $(m.heirsBase), $(m.heirsPlan)]] }),
  sum: (m, c, p) => ({ put: $(p.gift), moved: m.outside, counted: p.gift, saved: m.saved }),
  keep: ['Access through your spouse while you’re married', 'A right to swap assets, if the trust allows it', 'Growth protected for the next generation'],
  give: ['Direct ownership, for good', 'A step-up in basis on the trust’s assets', 'Access if your spouse dies or you divorce'],
  who: ['Drafts each trust so the two aren’t mirror images', 'Files the gift tax return and allocates GST exemption', 'Picks growth assets and checks you can spare them'],
  law: 'IRC §§2036, 2523, 677; United States v. Estate of Grace (U.S. 1969); Rev. Rul. 2004-64'
},
{
  id: 'dynasty', group: 'exempt', name: 'Dynasty trust', short: 'Dynasty trust',
  title: 'Dynasty trust: <em>taxed once, not every generation</em>',
  line: 'Money left outright can be taxed again each time a generation passes. A long-term trust uses your gift and generation-skipping exemptions once, then keeps going.',
  inputs: [money('gift', 'Gift to the trust', 1e6, 15e6, 5e5, 10e6), yrs('gen', 'Years between generations', 15, 40, 25), rate('growth', 'Growth after spending and tax', 0, .05, .0025, 0)],
  run: (c, p) => models.dynasty(c, p),
  tanks: () => [{ id: 'o', side: 'L', name: 'Left outright', sub: 'in each heir’s estate' }, { id: 't', side: 'R', name: 'Dynasty trust', sub: 'for every generation' }],
  steps(m, c, p) {
    const O = m.outright, T = m.trust, who = ['', 'your children', 'your grandchildren', 'your great-grandchildren'];
    const beat = k => { const before = O[k] / (1 - FED_RATE), tax = before * FED_RATE; return { fill: { o: [[O[k], 'own'], [tax, 'tax', 'Estate tax']], t: [[T[k], 'heir']] }, meter: [['Left in the trust', T[k], 'heir'], ['Left outright', O[k], 'own'], k === 3 ? ['More for the family', T[3] - O[3]] : null] }; };
    return [
      { t: 'Two paths', h: `The same ${$(p.gift)}, left two ways`, say: `Your exemption covers the first transfer either way. The trust also uses your generation-skipping (GST) exemption, ${$(c.fig.gstExemption)} in ${c.year}.`,
        fill: { o: [[O[0], 'own']], t: [[T[0], 'heir']] }, meter: [['In the trust', T[0], 'heir'], ['Left outright', O[0], 'own'], null] },
      { t: 'Children', h: 'At your children’s deaths', say: `If their own estates have already used their exemptions, 40% of the outright money goes to tax. The trust isn’t in their estates, so nothing is due.`, ...beat(1) },
      { t: 'Grandchildren', h: 'At your grandchildren’s deaths', say: `Taxed again at 40%. The trust has paid for homes, schools and businesses along the way, and still hasn’t been taxed.`, ...beat(2) },
      { t: 'Great-grandchildren', h: 'At your great-grandchildren’s deaths', say: `${p.growth === 0 ? 'With no growth at all, ' : ''}${$(O[3])} is left of the outright money after three rounds of tax. The trust holds ${$(T[3])}. Illinois lets a trust like this last indefinitely if it opts in.`, ...beat(3) },
      { t: 'If it goes wrong', risk: 1, h: 'Miss the GST step, and a tax comes back', say: `If no GST exemption is assigned to the trust, a separate 40% tax applies when money reaches grandchildren. It’s assigned on a gift tax return, and a spouse can’t inherit what’s unused. A trust this long also has to allow for new trustees and terms.`,
        fill: { o: [[O[2], 'own']], t: [[T[2] * .6, 'heir'], [T[2] * .4, 'tax', 'GST tax']] }, meter: [['Left in the trust', T[2] * .6, 'heir'], ['GST tax', T[2] * .4, 'tax'], ['Lost to the mistake', T[2] * .4, 'bad']] }
    ];
  },
  rows: (m, c, p) => ({ head: ['After the death of', 'Left outright', 'Dynasty trust'], body: [['You', $(m.outright[0]), $(m.trust[0])], ['Your children', $(m.outright[1]), $(m.trust[1])], ['Your grandchildren', $(m.outright[2]), $(m.trust[2])], ['Your great-grandchildren', $(m.outright[3]), $(m.trust[3])]] }),
  sum: (m, c, p) => ({ put: $(p.gift), moved: m.trust[3], counted: p.gift, saved: m.saved, note: 'Over three generations' }),
  keep: ['Rules that outlast you: when, how much, for what', 'Protection from divorce, lawsuits and creditors', 'Trustees you choose'],
  give: ['Heirs never own it outright', 'A step-up in basis on the trust’s assets', 'Running costs for decades'],
  who: ['Picks the state, trustees and power to amend', 'Allocates GST exemption on the gift tax return', 'Invests for decades and prepares heirs to take part'],
  law: 'IRC §§2601–2642; 765 ILCS 305 (Illinois). Each heir’s own exemption is assumed to be used up'
},

/* ============================ CHARITY ============================ */
{
  id: 'crt', group: 'charity', name: 'Charitable remainder trust', short: 'Charitable remainder (CRT)',
  title: 'Charitable remainder trust: <em>income first, charity after</em>',
  line: 'Give appreciated stock to a trust. It sells without paying tax up front, pays you for life or up to 20 years, then leaves what remains to charity.',
  inputs: [money('stock', 'Stock put in the trust', 5e5, 20e6, 25e4, 5e6), money('basis', 'What you paid for it', 0, 10e6, 1e5, 5e5), rate('payout', 'Paid to you each year', .05, .12, .0025, .06), yrs('term', 'Years of payments', 5, 20, 20)],
  fix(p) { p.basis = Math.min(p.basis, p.stock); },
  run: (c, p) => models.crt(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'get the payments' }, { id: 't', side: 'R', name: 'Remainder trust', sub: 'sells and reinvests' }, { id: 'c', side: 'R', name: 'Charity', sub: 'gets what’s left' }],
  steps(m, c, p) {
    const g = GAIN_RATE[c.state];
    return [
      { t: 'If you sell', h: `Selling yourself costs ${$(m.tax)} up front`, say: `${$(m.gain)} of gain is taxed at about ${pct(g, 2)} (${IL(c) ? '20% federal, 3.8% net investment income tax and 4.95% Illinois' : '20% federal and 3.8% net investment income tax'}). You’d have ${$(m.net)} left to invest.`,
        fill: { y: [[m.net, 'own', 'Left to invest'], [m.tax, 'tax', 'Gains tax', stGain(c, m.gain)]], t: [], c: [] }, meter: [['Left to invest', m.net, 'own'], ['Capital gains tax now', m.tax, 'tax', stGain(c, m.gain)], null] },
      { t: 'Give it to the trust', h: 'The trust sells and keeps all of it working', say: `The trust doesn’t pay tax on the sale, so the full ${$(p.stock)} is reinvested. You may deduct the part expected to reach charity, about ${$(m.deduction)}, within yearly income limits.`,
        fill: { y: [], t: [[p.stock, 'charity']], c: [] }, flow: [{ from: 'y', to: 't', label: `stock, ${S(p.stock)}`, tone: 'own', v: p.stock }], meter: [['Invested in the trust', p.stock, 'charity'], ['Income tax deduction', m.deduction, 'back'], null] },
      { t: 'Get paid', h: `You receive ${pct(p.payout, 2)} of the trust each year`, say: `About ${$(m.first)} in the first year, and ${$(m.income)} over ${p.term} years, against ${$(m.incomeSold)} from selling and paying out at the same rate. The gain isn’t erased: it’s taxed to you bit by bit as payments arrive.`,
        fill: { y: [[m.income, 'back', 'Payments']], t: [[m.charity, 'charity']], c: [] }, flow: [{ from: 't', to: 'y', label: `${pct(p.payout, 2)} a year`, tone: 'back', v: m.income, comb: p.term }], meter: [['Payments from the trust', m.income, 'back'], ['Payments if you’d sold', m.incomeSold, 'count'], ['More income over the term', m.income - m.incomeSold]] },
      { t: 'Charity', h: 'What’s left goes to your cause', say: `${$(m.charity)} passes to charity, and none of it is in your estate. Family can be made whole another way, often with life insurance in a trust.`,
        fill: { y: [[m.income, 'back', 'Payments']], t: [], c: [[m.charity, 'charity']] }, flow: [{ from: 't', to: 'c', label: S(m.charity), tone: 'charity', v: m.charity }], meter: [['To charity', m.charity, 'charity'], ['To you, over the years', m.income, 'back'], null] },
      { t: 'If it goes wrong', risk: 1, h: m.pass ? 'It can’t be undone, and the limits are firm' : 'These numbers fail the 10% test', say: `${m.pass ? `At least 10% has to be projected to reach charity; here it’s ${pct(m.remainder, 0)}.` : `At least 10% has to be projected to reach charity, and here it’s only ${pct(m.remainder, 0)}. The trust wouldn’t qualify.`} If the stock is already under contract to sell, the gain is yours anyway. And since July 2026, the IRS lists certain annuity trusts that claim to make the gain disappear as tax shelters.`,
        fill: { y: [[m.net, 'own', 'Left to invest'], [m.tax, 'tax', 'Gains tax', stGain(c, m.gain)]], t: [], c: [] }, meter: [['Projected share to charity', m.remainder * p.stock, 'charity'], ['Minimum share required', .1 * p.stock, 'count'], null] }
    ];
  },
  rows: (m, c, p) => ({ head: [`Over ${p.term} years`, 'Sell and invest', 'Remainder trust'], body: [['Capital gains tax up front', $(m.tax), '$0'], ['Invested from day one', $(m.net), $(p.stock)], ['Payments to you, before tax', $(m.incomeSold), $(m.income)], ['Income tax deduction', '$0', $(m.deduction)], ['Left at the end', `${$(m.leftSold)} to family, taxable`, `${$(m.charity)} to charity`]] }),
  sum: (m, c, p) => ({ put: $(p.stock) + ' of stock', moved: p.stock, counted: 0, saved: 0, text: `${S(m.tax)} gains tax spread out`, note: 'Remainder goes to charity, not family' }),
  keep: ['Payments for life or up to 20 years', 'An income tax deduction now', 'A diversified portfolio without the upfront tax'],
  give: ['The principal, which goes to charity', 'Any way to undo it', 'An inheritance for family, unless replaced'],
  who: ['Drafts the trust and names the charity', 'Claims the deduction and tracks how payments are taxed', 'Times the gift before any sale and reinvests the proceeds'],
  law: 'IRC §664; Treas. Reg. §1.664-1(d). From 2026, itemized charitable deductions count only above 0.5% of income and save at most 35%'
},
{
  id: 'clat', group: 'charity', name: 'Charitable lead trust', short: 'Charitable lead (CLAT)',
  title: 'Charitable lead trust: <em>charity first, family after</em>',
  line: 'A trust pays your charity a fixed amount for years. What’s left goes to your family. Set the payments high enough and the gift to family counts as zero.',
  inputs: [money('assets', 'Put in the trust', 1e6, 30e6, 5e5, 5e6), yrs('term', 'Years of payments to charity', 5, 30, 20), rate('growth', 'Growth of the trust', .02, .12, .005, .08)],
  run: (c, p) => models.clat(c, p),
  tanks: () => [{ id: 'y', side: 'L', name: 'You', sub: 'fund the trust' }, { id: 't', side: 'R', name: 'Lead trust', sub: 'pays charity first' }, { id: 'c', side: 'R', name: 'Charity', sub: 'fixed yearly gift' }, { id: 'h', side: 'R', name: 'Family', sub: 'gets what’s left' }],
  steps(m, c, p) {
    return [
      { t: 'Fund it', h: `${$(p.assets)} goes into the trust`, say: 'It works best with giving you already planned to do. The trust makes those gifts for you.',
        fill: { y: [], t: [[p.assets, 'charity']], c: [], h: [] }, flow: [{ from: 'y', to: 't', label: S(p.assets), tone: 'own', v: p.assets }], meter: [['Moved across the line', p.assets, 'heir'], ['Exemption used at full value', p.assets, 'count'], null] },
      { t: 'Set the payments', h: `Charity gets ${$(m.pay)} a year`, say: `At this month’s ${pct(c.rates.r7520)} IRS rate, ${p.term} payments of that size are worth the full ${$(p.assets)} today. So the gift to your family counts as zero. Charitable trusts may also use either of the last two months’ rates, whichever is lowest.`,
        fill: { y: [], t: [[p.assets, 'charity', 'Owed to charity']], c: [], h: [] }, flow: [{ from: 't', to: 'c', label: `${S(m.pay)} a year`, tone: 'charity', dash: 1 }], meter: [['Value of payments to charity', p.assets, 'charity'], ['Counted as a gift to family', 0, 'count'], null] },
      { t: 'Years pass', h: `${$(m.given)} reaches your cause`, say: m.rem > 1000 ? `The trust earns ${pct(p.growth)} a year against a ${pct(c.rates.r7520)} hurdle. The difference builds up behind the payments.` : `The trust earns ${pct(p.growth)} a year, which isn’t enough to beat the ${pct(c.rates.r7520)} hurdle. Charity is paid, and nothing is left over.`,
        fill: { y: [], t: [[m.rem, 'heir', 'Left over']], c: [[m.given, 'charity']], h: [] }, flow: [{ from: 't', to: 'c', label: '', tone: 'charity', v: m.given, comb: p.term }], meter: [['Paid to charity', m.given, 'charity'], ['Left in the trust', m.rem, 'heir'], null] },
      { t: 'Family', h: m.rem > 1000 ? `Your family receives ${$(m.rem)}` : 'Nothing is left for family this time', say: m.rem > 1000 ? 'It passes with no gift or estate tax, and no exemption used.' : 'Charity still received every payment, and no exemption was used.',
        fill: { y: [], t: [], c: [[m.given, 'charity']], h: [[m.rem, 'heir']] }, flow: m.rem > 1000 ? [{ from: 't', to: 'h', label: S(m.rem), tone: 'heir', v: m.rem }] : [], meter: [['To your family', m.rem, 'heir'], ['Counted against your exemption', 0, 'count'], ['To charity', m.given]] },
      { t: 'If it goes wrong', risk: 1, h: 'Weak early returns are hard to recover from', say: `Payments are fixed. Three years of 10% losses at the start, then ${pct(p.growth)} a year, ${m.poor.empty ? `would empty this trust in year ${m.poor.empty} and leave family nothing` : `would leave family ${$(m.poor.rem)}`}. Today’s ${pct(c.rates.r7520)} hurdle is a high bar; this works best when rates are low.`,
        fill: { y: [], t: [], c: [[m.poor.given, 'charity']], h: [[m.poor.rem, 'heir']] }, flow: [{ from: 't', to: 'c', label: '', tone: 'charity', v: m.poor.given, comb: m.poor.empty || p.term }, ...(m.poor.rem > 0 ? [{ from: 't', to: 'h', label: '', tone: 'heir', v: m.poor.rem }] : [])], meter: [['To charity', m.poor.given, 'charity'], ['To your family', m.poor.rem, 'heir'], ['Exemption lost', 0]] }
    ];
  },
  rows: (m, c, p) => ({ head: [`After ${p.term} years`, 'Keep it, leave it at death', 'Lead trust'], body: [['To charity', '$0', $(m.given)], ['To family', $(m.base - m.taxOnBase), $(m.rem)], ['Estate tax', $(m.taxOnBase), '$0'], ['Exemption used', '$0', '$0']] }),
  sum: (m, c, p) => ({ put: $(p.assets), moved: m.rem, counted: 0, saved: 0, text: `${S(m.given)} to charity`, note: 'Family gets what beats the IRS rate' }),
  keep: ['Yearly gifts to causes you choose', 'Your whole exemption', 'A head start for family later'],
  give: ['The income for the whole term', 'Family’s access until it ends', 'A step-up in basis on what passes'],
  who: ['Drafts the trust and its payment formula', 'Files the trust’s return and charitable deductions', 'Invests to cover fixed payments and still grow'],
  law: 'IRC §§170(f)(2)(B), 2055(e)(2)(B), 2522(c)(2)(B), 7520(a)'
},

/* ============================ COST BASIS ============================ */
{
  id: 'basis', group: 'basis', name: 'Keep it, give it or swap it', short: 'Step-up and swaps',
  title: 'Cost basis: <em>keep it, give it or swap it</em>',
  line: 'Assets you still own at death get a new cost basis, which wipes out the capital gain. Assets you gave away don’t. Which tax is bigger decides what to give.',
  inputs: [money('asset', 'Value today', 5e5, 20e6, 25e4, 5e6), money('basis', 'What you paid for it', 0, 10e6, 1e5, 5e5)],
  fix(p) { p.basis = Math.min(p.basis, p.asset); },
  run: (c, p) => models.basis(c, p),
  tanks: () => [{ id: 'k', side: 'L', name: 'Keep it', sub: 'step-up, then estate tax' }, { id: 'g', side: 'R', name: 'Give it', sub: 'your cost carries over' }, { id: 's', side: 'R', name: 'Give, then swap', sub: 'cash in, stock back' }],
  steps(m, c, p) {
    const P = m.parts, T = m.taxed, F = m.free, r = pct(m.gr, 2), best = T.keep > T.give ? 'Keeping' : 'Giving';
    return [
      { t: 'The asset', h: `${$(p.asset)} today, bought for ${$(p.basis)}`, say: `In ${c.years} years at ${pct(c.growth)} it’s worth ${$(m.V)}, and ${$(m.gain)} of that is gain. A sale would be taxed at about ${r}${IL(c) ? ' in Illinois' : ''}.`,
        fill: { k: [[p.basis, 'own', 'Cost'], [m.V - p.basis, 'grow', 'Gain']], g: [], s: [] }, meter: [['Value at death', m.V, 'own'], ['Gain inside it', m.gain, 'grow'], null] },
      { t: 'Keep it', h: 'Keep it: estate tax, but no gain', say: `Heirs inherit at today’s value, so the gain is gone. If your estate is over the exemption, ${taxName(c)} takes about ${$(P.keepTaxed.est)}.`,
        fill: { k: [[T.keep, 'heir', 'To heirs'], [P.keepTaxed.est, 'tax', 'Estate tax', stEstate(c, m.V)]], g: [], s: [] }, meter: [['To heirs if you keep it', T.keep, 'heir'], ['Estate tax', P.keepTaxed.est, 'tax', stEstate(c, m.V)], null] },
      { t: 'Give it', h: 'Give it now: less estate tax, but the gain goes too', say: `Only today’s ${$(p.asset)} counts, not the growth. But heirs take over your ${$(p.basis)} cost, and owe about ${$(P.giveTaxed.gain)} if they sell. ${best} comes out ahead here.`,
        fill: { k: [[T.keep, 'heir', 'To heirs'], [P.keepTaxed.est, 'tax', 'Estate tax', stEstate(c, m.V)]], g: [[T.give, 'heir', 'To heirs'], [P.giveTaxed.est + P.giveTaxed.gain, 'tax', 'Both taxes', stGain(c, m.gain)]], s: [] }, meter: [['To heirs if you give it', T.give, 'heir'], ['To heirs if you keep it', T.keep, 'heir'], ['Difference', Math.abs(T.give - T.keep)]] },
      { t: 'Then swap', h: 'Swap cash for the stock before you die', say: 'Many trusts let you trade assets of equal value. You take the low-cost stock back, so it gets the step-up, and leave cash in the trust, which has no gain. The growth stays outside your estate.',
        fill: { k: [[T.keep, 'heir', 'To heirs'], [P.keepTaxed.est, 'tax', 'Estate tax', stEstate(c, m.V)]], g: [[T.give, 'heir', 'To heirs'], [P.giveTaxed.est + P.giveTaxed.gain, 'tax', 'Both taxes', stGain(c, m.gain)]], s: [[T.swap, 'heir', 'To heirs'], [P.swap.est, 'tax', 'Estate tax']] }, flow: [{ from: 'k', to: 's', label: 'cash in, stock back', tone: 'heir', dash: 1 }], meter: [['To heirs with a swap', T.swap, 'heir'], ['To heirs if you only give it', T.give, 'heir'], ['Gains tax avoided', P.giveTaxed.gain]] },
      { t: 'No estate tax', h: 'If no estate tax is due, keep it', say: `When the whole estate fits under the exemption, giving the asset away only costs your heirs: ${$(P.giveFree.gain)} of gains tax they’d never have owed. Low-cost assets are often the last thing to give.`,
        fill: { k: [[F.keep, 'heir', 'To heirs']], g: [[F.give, 'heir', 'To heirs'], [P.giveFree.gain, 'tax', 'Gains tax', stGain(c, m.gain)]], s: [] }, meter: [['To heirs if you keep it', F.keep, 'heir'], ['To heirs if you give it', F.give, 'heir'], ['Cost of giving it', F.keep - F.give, 'bad']] },
      { t: 'If it goes wrong', risk: 1, h: 'A swap has to be equal, and in time', say: `If the cash is worth less than the stock, the difference is a gift. If you die before swapping, the IRS’s position is that the trust’s assets keep your old cost, a point now being argued in Tax Court. Someone should check the trust’s basis every year.`,
        fill: { k: [], g: [[T.give, 'heir', 'To heirs'], [P.giveTaxed.est + P.giveTaxed.gain, 'tax', 'Both taxes', stGain(c, m.gain)]], s: [] }, meter: [['To heirs with a swap', T.swap, 'heir'], ['To heirs without one', T.give, 'heir'], ['Cost of missing it', T.swap - T.give, 'bad']] }
    ];
  },
  rows: (m, c) => ({ head: ['If the estate is over the exemption', 'Keep it', 'Give it', 'Give, then swap'], body: [['Value at death', $(m.V), $(m.V), $(m.V)], ['Estate tax', $(m.parts.keepTaxed.est), $(m.parts.giveTaxed.est), $(m.parts.swap.est)], ['Gains tax if heirs sell', '$0', $(m.parts.giveTaxed.gain), '$0'], ['To heirs', $(m.taxed.keep), $(m.taxed.give), $(m.taxed.swap)]] }),
  sum: (m, c, p) => ({ put: $(p.asset), moved: m.V, counted: p.asset, saved: m.taxed.swap - m.taxed.keep, note: 'Give, then swap, against keeping it' }),
  keep: ['Flexibility to decide later, if the trust allows swaps', 'A step-up on what you still own at death'],
  give: ['A step-up on anything given and not swapped back', 'Enough cash or high-cost assets on hand to make a swap'],
  who: ['Writes the swap power into the trust', 'Documents equal values and reports the trade', 'Tracks cost basis inside and outside every trust'],
  law: 'IRC §§1014, 1015, 675(4)(C); Rev. Rul. 2023-2; Belmont Investments v. Commissioner, No. 14039-25 (pending)'
}
];

/* ---------- shorter entries: the front of each card. The back is in js/explain.js, under the same id. ---------- */
export const MORE = [
  { id: 'partnership-freeze', name: 'Preferred partnership freeze', use: 'Family businesses', what: 'You hold a preferred interest with a fixed yearly payment. Your children hold the common interest, which gets all the growth.', keep: 'A steady, fixed return', watch: 'Payments have to meet strict rules, or the whole interest counts as a gift', law: 'IRC §2701' },
  { id: 'self-canceling-note', name: 'Self-canceling note', use: 'Serious health concerns', what: 'You sell an asset for a note that ends if you die. Whatever is unpaid never reaches your estate.', keep: 'Payments while you live', watch: 'The price has to include a premium for the cancellation. The IRS challenges sales by people known to be near death', law: 'Estate of Costanza (6th Cir. 2003)' },
  { id: 'private-annuity', name: 'Private annuity', use: 'Income for life', what: 'You sell an asset to family for payments that last as long as you do. Nothing is left in your estate from the sale.', keep: 'Lifetime payments', watch: 'Live longer than expected and you can be paid more than the asset was worth', law: 'IRC §§72, 7520' },
  { id: 'pay-over-time', name: 'Paying the tax over 14 years', use: 'Estates that are mostly a business', what: 'If a closely held business is more than 35% of the estate, its share of the tax can be paid over about 14 years. The first four are interest only, and part of the interest is at 2%.', keep: 'The business, unsold', watch: 'Selling too much of the business makes the whole balance due', law: 'IRC §6166' },
  { id: 'special-use', name: 'Special-use valuation', use: 'Farms and working land', what: 'Land used for farming or a family business is valued for that use, not for what a developer would pay. The reduction has a yearly cap.', keep: 'The farm', watch: 'Family has to keep working it for ten years, or the tax comes back', law: 'IRC §2032A; Rev. Proc. 2025-32 and 2026-35' },
  { id: 'asset-protection-trust', name: 'Asset protection trust', use: 'Lawsuit exposure', what: 'In about 20 states you can set up a trust, stay a possible beneficiary, and still shield it from later creditors. Illinois isn’t one of them.', keep: 'A chance of receiving money back', watch: 'If you live in a state without these trusts, the protection may not hold', law: 'State law, such as Delaware, Nevada and South Dakota' },
  { id: 'disclaimer-trust', name: 'Disclaimer trust', use: 'Couples who want to decide later', what: 'Everything goes to the survivor, who then has nine months to turn part of it down. That part goes into a credit shelter trust.', keep: 'The choice, until the facts are known', watch: 'The survivor can’t accept any benefit first, and often doesn’t follow through', law: 'IRC §2518' },
  { id: 'non-citizen-spouse', name: 'Trust for a non-citizen spouse', use: 'A spouse who isn’t a U.S. citizen', what: 'The unlimited marital deduction is only for a spouse who’s a citizen. A qualified domestic trust (QDOT) restores the deferral.', keep: 'No tax at the first death', watch: 'A U.S. trustee is required, and most principal paid out is taxed. Yearly gifts to a non-citizen spouse are capped', law: 'IRC §§2056A, 2523(i)' },
  { id: 'ira-to-charity', name: 'Retirement accounts to charity', use: 'Families who give', what: 'Heirs owe income tax on an inherited IRA, and charity doesn’t. Leave charity the IRA and leave heirs the assets with a step-up.', keep: 'Full use of the account for life', watch: 'It’s done on the beneficiary form, not in the will', law: 'IRC §§401(a)(9), 691, 2055' },
  { id: 'giving-fund', name: 'Donor-advised fund or foundation', use: 'A large income year', what: 'Give now, take the deduction now, and choose the charities over time. A foundation adds control and a family role, with more rules.', keep: 'A say in where grants go', watch: 'The gift is final. Deductions count only above 0.5% of income and save at most 35%', law: 'IRC §§170, 4941–4945, 4966' },
  { id: 'upstream', name: 'Upstream planning', use: 'Parents with unused exemption', what: 'Give a parent a power over trust assets, so those assets pass through the parent’s estate and come back with a new cost basis.', keep: 'The family’s assets, with the gain erased', watch: 'The parent’s creditors and will matter, and a death within a year of a direct gift can cancel the benefit', law: 'IRC §§1014(e), 2041' },
  { id: 'moving', name: 'Moving to another state', use: 'Estates in high-tax states', what: 'Leaving a state with its own estate tax can remove that tax. Real estate left behind is still taxed there.', keep: 'Your assets, under new rules', watch: 'The move has to be real: home, license, doctors, days', law: 'See the States tab' }
];
