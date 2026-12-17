// The longer explanations: the back of each More strategies card, the terms, the rulings, and how numbers are figured.
// Words only, plus the small bars beside them. The math is in js/engine.js, the showing and hiding in js/panels.js.
// c = shared settings (state, year, fig, rates, caps, rateName). No year's figure is typed into the text: use c.
import { examples, estateTax, ilTax, grow, marginal, GAIN_RATE, INCOME_TOP } from './engine.js';
import { FIGURES } from './figures.js';
import { $, S, pct, exact } from './format.js';

/* ---------- bars and small tables ---------- */
// rows: { n: name, end: what it adds up to, segs: [[value, tone, label, cuts]] }. Every row shares one scale.
export function bars(rows) {
  const sum = r => r.segs.reduce((a, s) => a + s[0], 0), top = Math.max(...rows.map(sum), 1);
  return `<div class="xb">${rows.map(r => `<div class="xb-row"><div class="xb-top"><span>${r.n}</span><b>${r.end}</b></div><div class="xb-track">${r.segs.filter(s => s[0] > 0).map(([v, tone, label, cuts]) => {
    const w = v / top * 100; return `<i class="t-${tone}${cuts ? ' cuts' : ''}" style="width:${w.toFixed(2)}%${cuts ? `;--cuts:${cuts}` : ''}">${label ? `<span>${label}</span>` : ''}</i>`; }).join('') || '<em>Nothing</em>'}</div></div>`).join('')}</div>`;
}
const grid = (head, body) => `<table class="xt">${head ? `<thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(r => `<tr>${r.map((x, i) => i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
const sums = rows => `<table class="xt sums"><tbody>${rows.map(([a, b, k]) => `<tr class="${k || ''}"><th scope="row">${a}</th><td class="n">${b}</td></tr>`).join('')}</tbody></table>`;
const ps = (...t) => t.filter(Boolean).map(x => `<p>${x}</p>`).join('');
const gains = c => c.state === 'IL' ? 'federal 20%, the 3.8% investment tax and Illinois 4.95%' : 'federal 20% and the 3.8% investment tax';
// a tax on a gain, split into what goes to Washington and what goes to Illinois
const gainSegs = (c, v) => c.state === 'IL' ? [[v * (1 - .0495 / GAIN_RATE.IL), 'tax', ''], [v * .0495 / GAIN_RATE.IL, 'st', '']] : [[v, 'tax', '']];
const fedOnly = c => `Federal tax only, with one person’s ${$(c.fig.fedExemption)} exemption for ${c.year}.`;

/* ================= The back of each card =================
   big: [number, what it is]   plain: the short version   steps: how it works   ex: { h, html, take, note }
   asks: [question, answer]    wrong: what can go wrong   who: [attorney, CPA, advisor team]   see: walk-through or card ids */
export const BRIEFS = {
  'partnership-freeze': c => {
    const x = examples.freeze();
    return {
      big: [$(x.good.common), `to the children after ${x.years} years, from a ${$(x.gift)} gift`],
      plain: 'You split a family business into two kinds of ownership. You keep the preferred share, which pays you a fixed amount every year and doesn’t grow. Your children get the common share, which is worth whatever is left over. If the business grows, the growth is theirs.',
      steps: ['The business is divided into preferred and common interests, and an appraiser values each one.', `You keep the preferred. Here it’s worth ${$(x.preferred)} and pays 8%, or ${$(x.pay)} a year.`, `You give the children the common. It has to count as at least 10% of the company, so this gift uses ${$(x.gift)} of exemption.`, 'You’re paid first every year. Whatever the business earns beyond that builds up in the children’s share.'],
      ex: { h: `A ${$(x.value)} business, ${x.years} years later`,
        html: bars([{ n: 'If it earns 10% a year', end: `${S(x.good.common)} to the children`, segs: [[x.good.pref, 'own', 'Your preferred'], [x.good.common, 'heir', 'The children’s common']] }, { n: 'If it earns 5% a year', end: 'Nothing to the children', segs: [[x.slow.pref, 'own', '']] }]),
        take: `The business has to earn more than your yearly payment, ${pct(x.hurdle)} of its value here, before the children’s share grows at all.`,
        note: `Before income tax. You’d also have been paid ${$(x.good.paid)} along the way, and whatever you don’t spend stays in your estate.` },
      asks: [['Do I still run the company?', 'Usually, yes. The vote can stay with your share. Your attorney sets that up so it doesn’t pull the children’s share back into your estate.'], ['What if the business has a bad year?', 'A payment can be up to four years late and still count as on time. Past that, what was missed can be added to your taxable estate.'], ['How is this different from selling to a trust?', 'Both pass on growth above a set return. A sale to a trust pays the IRS’s minimum rate and ends on a date. Here you stay an owner, and the payments usually run higher and don’t end.']],
      wrong: ['If the payments aren’t fixed and cumulative, the IRS can value your preferred at zero. Then nearly the whole business counts as the gift.', 'If growth is slow, the payments drain the business and the children end up with less.'],
      who: ['Drafts the preferred terms to meet the section 2701 rules', 'Reports the gift and tracks every payment', 'Tests whether the business can afford the payments'],
      see: ['idgt', 'grat', 'flp'], law: 'IRC §2701'
    };
  },
  'self-canceling-note': () => {
    const x = examples.scin();
    return {
      big: [$(x.canceled), `never has to be paid, if the seller dies after ${x.dies} years`],
      plain: 'You sell an asset to your children, or to a trust for them, and take back a note. The note says that if you die before it’s paid off, the rest is canceled, so there’s nothing left to tax in your estate. Because the buyer might never pay in full, the buyer has to pay extra for that chance.',
      steps: ['An appraiser values the asset. An actuary sets the extra amount from your age and health.', 'You sell for the higher price, or a higher interest rate, and take back the note.', 'The buyer pays on schedule, and both sides keep records, as they would with a bank.', 'If you die first, the note ends and the unpaid part isn’t in your estate. If you outlive it, you’ve been paid in full, extra included.'],
      ex: { h: `A ${$(x.worth)} asset, sold for a ${$(x.note)} ten-year note`,
        html: bars([{ n: `The seller dies after ${x.dies} years`, end: `${S(x.canceled)} canceled`, segs: [[x.paid, 'back', 'Paid to the seller'], [x.canceled, 'heir', 'Canceled']] }, { n: `The seller lives all ${x.term} years`, end: `${S(x.note - x.worth)} over its value`, segs: [[x.note, 'back', 'Paid to the seller']] }]),
        take: 'The family comes out ahead only if the seller dies early. A seller who outlives the note puts more into the estate than the asset was worth.',
        note: `Equal payments of principal, with interest left out. The ${pct(x.premium, 0)} extra is an example. The real one depends on age and health.` },
      asks: [['Does it work if I’m already sick?', 'That’s where the IRS looks hardest. Its position is that your own medical history sets the value of the note, not the standard life tables.'], ['Is the gain taxed?', 'On a sale to a person, yes. If the note is canceled at death, the rest of the gain goes on the estate’s income tax return. A sale to a grantor trust is generally not a taxable sale.'], ['Has it held up in court?', 'Sometimes. An appeals court upheld one in 2003 because the family truly expected it to be paid. In 2015 the Davidson estate settled for about $388 million, after the IRS first claimed about $2.8 billion.']],
      wrong: ['If the extra is too small for your real health, the shortfall is a gift.', 'If payments are skipped or not documented, the court can ignore the sale and tax the whole asset in your estate. That happened in Spenlinhauer in 2025.'],
      who: ['Drafts the note and keeps the sale at arm’s length', 'Reports the sale, the interest and the gain', 'Tests whether the buyer can afford the payments'],
      see: ['private-annuity', 'idgt', 'family-loan'], law: 'IRC §§453B, 691(a)(5); Estate of Costanza (6th Cir. 2003); CCA 201330033; Estate of Davidson (settled 2015); Estate of Spenlinhauer, T.C. Memo. 2025-134'
    };
  },
  'private-annuity': c => {
    const x = examples.annuity(c);
    return {
      big: [$(x.pay), `a year for life, at age ${x.age}, for a ${$(x.worth)} asset`],
      plain: 'You hand an asset to your children, and they promise to pay you a set amount every year for as long as you live. The payments stop when you do, so nothing from the sale is left to tax. The size of the payment comes from IRS life tables and that month’s IRS rate.',
      steps: ['The asset is appraised.', `The payment is set so that, at an average lifespan, you’re paid what the asset is worth. At ${x.age} and a ${pct(c.rates.r7520)} rate, that’s ${$(x.pay)} a year.`, 'Your children own the asset from day one, along with its growth.', 'The payments end at your death, whether that’s early or late.'],
      ex: { h: `What the children get, and what they pay`,
        html: bars([{ n: 'The asset, on day one', end: S(x.worth), segs: [[x.worth, 'heir', 'To the children']] }, ...[5, 10, 20].map(n => ({ n: `You live ${n} years`, end: `${S(x.after(n))} paid`, segs: [[x.after(n), 'back', 'Paid to you']] }))]),
        take: `After a little over ${Math.floor(x.even)} years, the payments add up to more than the asset was worth. Its growth in the meantime can still leave the children ahead.`,
        note: `IRS life tables (2010CM) and the ${c.rateName} IRS rate, with payments at the end of each year.` },
      asks: [['What secures the payments?', 'Usually only your children’s promise. Adding collateral can change how the sale is taxed.'], ['When is the gain taxed?', 'Rules the IRS proposed in 2006 would tax all of it in the year of the sale. A sale to a grantor trust is generally not a taxable sale.'], ['Can a trust be the buyer?', 'Yes, if it’s well funded. The IRS asks whether the trust could keep paying until you turn 110. If it couldn’t, part of the transfer can count as a gift.']],
      wrong: ['A long life. The payments can exceed the asset’s value, and what you don’t spend is back in your estate.', 'Poor health. The standard tables can’t be used when there’s at least a 50% chance of death within a year.', 'A buyer who runs short of cash while you’re counting on the income.'],
      who: ['Drafts the annuity contract and the sale', 'Works out when the gain is taxed and reports each payment', 'Tests the payments against the buyer’s cash flow'],
      see: ['self-canceling-note', 'idgt', 'grat'], law: 'IRC §§72, 7520; Treas. Reg. §25.7520-3(b); Prop. Treas. Reg. §1.1001-1(j) (2006)'
    };
  },
  'pay-over-time': c => {
    const x = examples.installments(c, c.caps);
    return {
      big: [$(x.later), `of a ${$(x.tax)} tax, spread over ten yearly payments`],
      plain: 'Estate tax is normally due nine months after death. When a family business is most of what’s there, that can force a sale. If the business is more than 35% of the estate, its share of the tax can wait: interest only at first, then ten yearly payments.',
      steps: ['The executor works out how much of the estate is the business. It has to be more than 35%.', 'The choice is made on the estate tax return, filed on time.', 'Tax on everything else is due at nine months. The business’s share waits, with only interest due for the first four years.', 'Ten equal payments follow, with interest on the balance. The last is about 14 years after the tax was first due.'],
      ex: { h: `A ${$(x.estate)} estate with a ${$(x.business)} business`,
        html: bars([{ n: 'Paid all at once', end: `${S(x.tax)} at nine months`, segs: [[x.tax, 'tax', 'Due in cash']] }, { n: 'Paid over time', end: `${S(x.now)} at nine months`, segs: [[x.now, 'tax', 'Due in cash'], [x.later, 'taxlight', `Ten payments of ${S(x.each)}`, 10]] }]),
        take: 'The tax isn’t smaller. The business stays in one piece and has years of earnings to pay it from.',
        note: fedOnly(c) },
      asks: [['What does waiting cost?', `Interest is 2% on the first ${$(x.low)} of the delayed tax for ${c.year}, and 45% of the IRS’s regular late-payment rate on the rest. That interest isn’t deductible.`], ['Which businesses count?', 'An active one. The estate has to own all of it, or at least 20%, or it has 45 or fewer owners. Investments and most rentals held inside don’t count.'], ['Can we pay it off early?', 'Yes, at any time.']],
      wrong: ['Selling, or taking out, half or more of the business makes the whole balance due.', 'So can a missed payment, after a short grace period.', 'The IRS can ask for a bond or a lien on the business.'],
      who: ['Confirms the business qualifies and makes the election', 'Files the return and tracks interest and payments', 'Plans the cash for the first payment and the ten that follow'],
      see: ['ilit', 'flp', 'special-use'], law: `IRC §§6166, 6601(j); ${c.caps.source}`
    };
  },
  'special-use': c => {
    const x = examples.specialUse(c.caps);
    return {
      big: [$(x.most), `less federal tax, at most, for ${c.year}`],
      plain: 'A farm at the edge of town can be worth far more to a developer than it is as a farm. This rule lets the estate count the land at its value as a farm, as long as the family keeps farming it. Land used in a family business can qualify too.',
      steps: ['The farm or business property has to be at least half of the estate, and the land alone at least a quarter.', 'You or your family have to have used the land, and worked it in a real way, for five of the last eight years.', 'The executor elects it on the estate tax return, and everyone with an interest in the land signs an agreement.', 'The family keeps using it the same way for ten years.'],
      ex: { h: `Farmland a developer would buy for ${$(x.market)}`,
        html: bars([{ n: 'To a developer', end: S(x.market), segs: [[x.market, 'own', '']] }, { n: 'As farmland', end: S(x.farm), segs: [[x.farm, 'own', '']] }, { n: 'What the estate tax counts', end: S(x.counted), segs: [[x.counted, 'own', 'Counted'], [x.cut, 'skip', 'Left out']] }]),
        take: `The gap is ${$(x.market - x.farm)}, but the reduction stops at the yearly cap of ${$(c.caps.specialUse)}. At 40%, that’s ${$(x.saved)} less tax.`,
        note: `The ${c.year} cap. Assumes the estate is over the exemption by at least that much.` },
      asks: [['Can we rent the land out?', 'Carefully. A cash lease to someone outside the family usually ends the farm use. Renting to family has more room.'], ['What does it do to cost basis?', 'Heirs take the lower farm value as their cost basis, so a later sale has more gain to tax.'], ['What if we sell in year six?', 'A sale outside the family in the first ten years brings back tax, up to what the election saved.']],
      wrong: ['One heir who won’t sign. Everyone with an interest in the land has to agree.', 'Stopping the farm work within ten years. The tax comes back.'],
      who: ['Prepares the election and the family agreement', 'Values the land both ways and files the return', 'Weighs the tax saved against ten years of limits'],
      see: ['pay-over-time', 'basis', 'flp'], law: `IRC §§2032A, 1014(a)(3); ${c.caps.source}`
    };
  },
  'asset-protection-trust': () => ({
    big: ['About 20', 'states allow these trusts. Illinois isn’t one of them'],
    plain: 'Normally, if you can benefit from a trust you set up, your creditors can reach it. About 20 states have changed that rule. There you can put money in a trust, let an independent trustee decide whether any comes back to you, and shield it from people who sue you later.',
    steps: ['You choose a state that allows these trusts and name a trustee there.', 'You move part of what you own into the trust, while no claim is in sight.', 'The trustee, not you, decides whether to pay you.', 'Once the state’s waiting period is over, later creditors generally can’t reach what’s inside.'],
    ex: { h: 'How well it holds depends on where you live',
      html: grid(null, [['You live in a state that allows them', 'Strongest. Your own courts follow the same rule.'], ['You live in Illinois and use another state’s trust', 'Uncertain. A court can apply your home state’s law, as one did in Waldron v. Huber.'], ['You file for bankruptcy', 'A transfer from the past ten years can be undone if it was made to dodge a creditor.'], ['A claim is already in sight', 'Little or none. A court can reverse a transfer made to avoid it.']]),
      take: 'The earlier it’s set up, and the closer your ties to that state, the better it holds.', note: 'Published counts run from 14 to 21 states, depending on how each list reads the laws.' },
    asks: [['Does it lower estate tax?', 'It isn’t built for that. If you can still benefit, the IRS can argue the trust belongs in your estate. A spousal trust (SLAT) is the more common way to keep some access.'], ['How much should go in?', 'Only part. Keeping enough outside to pay your bills and debts is one of the things that makes it hold up.'], ['Isn’t that what insurance is for?', 'An umbrella policy pays for the claim and the defense. The trust deals with what’s above the policy’s limit.']],
    wrong: ['Moving assets after something has already gone wrong.', 'Taking money out whenever you like. It starts to look like your own account.'],
    who: ['Picks the state and drafts the trust', 'Files the gift and trust returns', 'Reviews liability coverage and what stays outside'],
    see: ['slat', 'dynasty', 'flp'], law: 'State law, such as Delaware, Nevada and South Dakota; 11 U.S.C. §548(e); Waldron v. Huber (Bankr. W.D. Wash. 2013)'
  }),
  'disclaimer-trust': c => {
    const x = examples.disclaimer(c);
    return {
      big: ['9 months', 'to decide, counted from the first death'],
      plain: 'Each will leaves everything to the survivor, which keeps things simple. But if the survivor turns down part of it, that part goes into a trust that skips the second estate tax. The choice is made after the death, when the size of the estate and the tax law are known.',
      steps: ['Each will leaves everything to the survivor, with a credit shelter trust as the backup.', 'At the first death, the survivor has nine months to decide how much to turn down.', 'The refusal is in writing, goes to the executor, and can’t be taken back.', 'That part moves into the trust, which can still support the survivor.'],
      ex: { h: `An Illinois couple with ${$(x.estate)}`,
        html: bars([{ n: 'The survivor keeps it all', end: `${S(x.all)} tax`, segs: [[x.estate - x.all, 'heir', 'To the children'], [x.all, 'st', '']] }, { n: `The survivor turns down ${$(x.down)}`, end: `${S(x.part)} tax`, segs: [[x.estate - x.part, 'heir', 'To the children'], [x.part, 'st', '']] }]),
        take: `Turning down ${$(x.down)}, the Illinois exemption, cuts the Illinois tax at the second death by ${$(x.saved)}.`,
        note: 'No growth between the two deaths. No federal tax is due at this size.' },
      asks: [['Why not just require the trust?', 'A required trust protects children from an earlier marriage and doesn’t depend on anyone’s choice. This way leaves the choice with the survivor.'], ['Can I still use what I turned down?', 'Through the trust, yes: its income, and principal for health, education and support. You can’t keep a free hand to send it to someone else.'], ['Can’t we share the Illinois exemption?', `No. Each spouse’s ${$(x.down)} is used at their own death or lost.`]],
      wrong: ['Using the money first. Taking any benefit from an asset, such as its dividends, ends the right to turn it down.', 'Waiting. Nine months go quickly after a death, and there’s no extension.'],
      who: ['Builds the option into both wills and prepares the refusal', 'Works out how much to turn down', 'Keeps accounts untouched while the survivor decides'],
      see: ['credit-shelter', 'portability', 'marital-trust'], law: 'IRC §2518; Treas. Reg. §25.2518-2'
    };
  },
  'non-citizen-spouse': c => {
    const x = examples.qdot(c);
    return {
      big: [$(x.tax), `of tax put off, on a ${$(x.estate)} estate`],
      plain: 'A spouse who’s a U.S. citizen can inherit any amount with no estate tax. A spouse who isn’t can’t, because the property might leave the country before it’s ever taxed. A qualified domestic trust, or QDOT, solves that: a U.S. trustee holds the money, and the tax waits.',
      steps: ['The property goes into a trust with at least one U.S. trustee: a citizen or a U.S. company.', 'The executor makes the election on the estate tax return.', 'Your spouse receives the income with no estate tax. Principal is taxed as it’s paid out, except for hardship.', 'What’s left is taxed at your spouse’s death, at the rates that applied to your estate.'],
      ex: { h: `${$(x.estate)} left to a spouse who isn’t a citizen`,
        html: bars([{ n: 'Left outright', end: `${S(x.tax)} tax now`, segs: [[x.estate - x.tax, 'own', 'To the spouse'], [x.tax, 'tax', 'Tax']] }, { n: 'Left in a QDOT', end: 'No tax now', segs: [[x.estate, 'own', 'Working for the spouse']] }]),
        take: `The ${$(x.tax)} isn’t forgiven. It stays invested for your spouse and is taxed later.`, note: fedOnly(c) },
      asks: [['Does a green card count?', 'No. The rule looks at citizenship, not where someone lives.'], ['What if my spouse becomes a citizen later?', 'The special tax can stop. It depends on where your spouse has lived since the death and what was already paid out.'], ['Can I give to my spouse now?', `Yes, up to ${$(c.caps.nonCitizenGift)} in ${c.year} without using exemption. The unlimited amount is only for spouses who are citizens.`]],
      wrong: ['Dipping into principal. Each withdrawal is taxed as if it had been in your estate.', 'A trust over $2 million has to use a U.S. bank as a trustee, or post a bond or letter of credit for 65% of its value.', 'Missing the election. Without it, the tax is due now.'],
      who: ['Drafts the trust to meet the QDOT rules', 'Makes the election and files for each taxed payment', 'Invests for income, which comes out free of the tax'],
      see: ['marital-trust', 'ilit', 'annual-gifts'], law: `IRC §§2056(d), 2056A, 2523(i); Treas. Reg. §20.2056A-2; ${c.caps.source}`
    };
  },
  'ira-to-charity': () => {
    const x = examples.ira();
    return {
      big: [$(x.more), 'more for the children, with the same gift to charity'],
      plain: 'Most IRA money has never been taxed. When your children inherit it, what they take out is income to them. A charity pays no income tax, so it keeps every dollar. If you’re leaving something to both, it matters who gets which account.',
      steps: ['Decide how much goes to charity, and name the charity on the IRA’s beneficiary form.', 'Leave your children the stock, the house or other assets that get a step-up in basis.', 'The charity receives the IRA and pays no income tax on it.', 'Your children can sell what they inherit with little or no gain to tax.'],
      ex: { h: `A ${$(x.ira)} IRA and ${$(x.stock)} of stock, half to charity either way`,
        html: bars([{ n: 'Children get the IRA', end: `They keep ${S(x.keepIra)}`, segs: [[x.keepIra, 'heir', 'Children'], [x.tax, 'tax', 'Income tax'], [x.stock, 'charity', 'Charity']] }, { n: 'Children get the stock', end: `They keep ${S(x.stock)}`, segs: [[x.stock, 'heir', 'Children'], [x.ira, 'charity', 'Charity']] }]),
        take: 'Charity receives the same amount both ways. Only the income tax changes.',
        note: `Assumes the children pay the top ${pct(INCOME_TOP, 0)} federal rate on the IRA and sell the stock at its value at death. Before any estate tax.` },
      asks: [['How long do children have to empty an inherited IRA?', 'Most have ten years, which can push the withdrawals into their highest-earning years.'], ['Can I give from the IRA while I’m alive?', 'Yes. From age 70½, money can go straight from an IRA to a charity without counting as your income, up to a yearly limit.'], ['Can I change my mind?', 'Any time. It’s a beneficiary form, and nothing is final until you die.']],
      wrong: ['Putting the gift in the will. A will doesn’t control an IRA, and using one to pay a set dollar gift can leave the estate owing the income tax.', 'An old form. Whatever the beneficiary form says wins, even over a newer will.'],
      who: ['Matches the will and trusts to the beneficiary forms', 'Compares the tax on each account', 'Updates the forms and keeps copies'],
      see: ['giving-fund', 'crt', 'basis'], law: 'IRC §§401(a)(9), 691, 2055'
    };
  },
  'giving-fund': () => {
    const x = examples.fund();
    return {
      big: [$(x.saved), `of federal income tax saved on a ${$(x.gift)} gift`],
      plain: 'You make one large gift in a year when your income is high, and take the deduction that year. The money is invested and goes out to charities over time. A donor-advised fund keeps it simple. A private foundation gives your family a board and more control, with more rules.',
      steps: ['Open the fund or foundation, and give cash or stock you’ve held for more than a year.', 'Take the deduction this year. Anything over the yearly limit carries forward for five more.', 'The money is invested, and its growth isn’t taxed to you.', 'Grants go out when you’re ready, and your children can take part.'],
      ex: { h: `${$(x.gift)} in cash, in a year with ${$(x.income)} of income`,
        html: bars([{ n: 'What counts as a deduction', end: S(x.counts), segs: [[x.counts, 'charity', 'Counts'], [x.floor, 'skip', '']] }, { n: 'Federal income tax saved', end: S(x.saved), segs: [[x.saved, 'heir', '']] }])
          + grid(['', 'Donor-advised fund', 'Private foundation'], [['Who decides on grants', 'You recommend, the sponsor approves', 'Your board'], ['Yearly limit, cash', '60% of income', '30% of income'], ['Yearly limit, stock', '30% of income', '20% of income'], ['Has to pay out', 'No yearly minimum', 'About 5% a year'], ['Tax on its investments', 'None', '1.39%']]),
        take: '', note: 'From 2026, gifts count only above 0.5% of income, and at the top bracket a deduction saves at most 35%.' },
      asks: [['Can I take the money back?', 'No. Once it’s given, it belongs to charity.'], ['Is stock better than cash?', 'Stock that has grown can be. You deduct its full value and nobody pays the gain. With a foundation, that applies to publicly traded stock; for most other assets you deduct only your cost.'], ['Can it pay my family?', 'A donor-advised fund can’t. A foundation can pay a fair salary for real work, under strict rules.']],
      wrong: ['Giving a little each year. The first 0.5% of income never counts, so putting several years into one can save more.', 'Giving a private business to a foundation. Together with your family, it can generally hold only 20%.'],
      who: ['Sets up a foundation and its rules, if you choose one', 'Times the gift and tracks what carries forward', 'Picks which shares to give'],
      see: ['crt', 'clat', 'ira-to-charity'], law: 'IRC §§68, 170, 4940–4945, 4966'
    };
  },
  upstream: c => {
    const x = examples.upstream(c);
    return {
      big: [$(x.tax), 'of capital gains tax erased'],
      plain: 'You own stock with a large gain. Your parent’s estate is far below the exemption. If your parent holds the right kind of power over a trust that owns the stock, the stock counts in your parent’s estate. It isn’t taxed there, but its cost basis resets to the value that day.',
      steps: ['You set up a trust to hold the stock, and give your parent a general power of appointment over it.', 'Your parent holds the power for life, and doesn’t have to use it.', 'At your parent’s death, the stock counts in their estate and their unused exemption covers it.', 'The trust carries on for your family, with the new cost basis.'],
      ex: { h: `${$(x.worth)} of stock, bought for ${$(x.basis)}`,
        html: bars([{ n: 'Sold without the plan', end: `${S(x.tax)} of gains tax`, segs: gainSegs(c, x.tax) }, { n: 'Through a parent in Illinois', end: `${S(x.ilParent)} of estate tax`, segs: [[x.ilParent, 'st', '']] }, { n: 'Through a parent in a state with no estate tax', end: 'No tax', segs: [] }]),
        take: `If your parent lives in Illinois, its ${$(c.fig.ilExemption)} exemption is the limit to watch, not the federal one.`,
        note: `Capital gains tax at ${pct(x.rate, 2)}: ${gains(c)}. Assumes your parent has little else of their own.` },
      asks: [['Why not just give my parent the stock?', 'If they die within a year and it comes back to you or your spouse, the old cost basis comes back too. It’s also open to their creditors, and their will decides who gets it.'], ['Could my parent leave it to someone else?', 'The power has to be real, so it’s possible. It’s often written narrowly, such as a power in favor of creditors only.'], ['Does this use my exemption?', 'Usually. A completed gift to the trust counts against yours, and its later growth is outside your estate.']],
      wrong: ['A parent with debts, care costs or a lawsuit. Creditors may be able to reach what the power covers.', 'No record at death. An appraisal and the parent’s estate tax return, if one is due, support the new basis.'],
      who: ['Drafts the trust and the power', 'Tracks the basis before and after', 'Finds the holdings with the largest gains'],
      see: ['basis', 'dynasty', 'ira-to-charity'], law: 'IRC §§1014(b)(9), 1014(e), 2041'
    };
  },
  moving: () => {
    const x = examples.moving();
    return {
      big: [$(x.saved), `less Illinois estate tax, on a ${$(x.estate)} estate`],
      plain: 'Illinois taxes the estates of people who live there, and property there no matter where its owner lives. Florida, Texas and Arizona have no estate tax. Make a real move, and most of the Illinois tax goes away. Keep a house in Illinois, and part of it stays.',
      steps: ['Make the new state your real home: where you live, vote, drive, bank and see your doctors.', 'Update your wills, trusts and powers of attorney for the new state.', 'Keep a record of the days you spend in each place.', 'Decide what to do with real estate you leave behind.'],
      ex: { h: `The Illinois tax on a ${$(x.estate)} estate`,
        html: bars([{ n: 'Stay in Illinois', end: S(x.stay), segs: [[x.stay, 'st', '']] }, { n: `Move, and keep a ${$(x.house)} house there`, end: S(x.left), segs: [[x.left, 'st', '']] }, { n: 'Move, and sell the house', end: 'No tax', segs: [] }]),
        take: `Illinois figures its tax on the whole ${$(x.estate)}, then charges the share that’s in Illinois: ${pct(x.share, 0)} here.`,
        note: 'Illinois tax only, with no growth. State estate tax is deductible on the federal return, so a family that owes both keeps about 60% of the saving.' },
      asks: [['Is owning a condo in Florida enough?', 'No. States look at where your life really is, and they can ask for records.'], ['How many days do I have to be away?', 'No single number settles it for estate tax. More than half the year in the new state helps, with everything else pointing the same way.'], ['What about income tax?', 'That changes too. Illinois taxes income at 4.95%, and Florida doesn’t tax it. Illinois still taxes rent and gains from property there.']],
      wrong: ['Moving back for care near the end. The state you live in at death is the one that taxes you.', 'Trading one tax for another. Twelve states and D.C. have an estate tax, and five tax the people who inherit.'],
      who: ['Documents the move and updates the estate plan', 'Files the part-year returns and handles any residency audit', 'Compares the full cost of living in each place'],
      see: ['credit-shelter', 'basis', 'annual-gifts'], law: 'Illinois Attorney General, estate tax fact sheet; 35 ILCS 405. See the States tab'
    };
  }
};

/* ================= Terms =================
   Found in the text by `find` (first mention in a block) and opened in the drawer. Order matters: longer phrases first. */
const later = c => { const y = Object.keys(FIGURES).map(Number).find(v => v > c.year); return y ? { y, f: FIGURES[y] } : null; };
export const TERMS = {
  gst: { find: 'generation-skipping(?: \\(GST\\))? exemptions?|GST exemption|generation-skipping', t: 'Generation-skipping tax', big: c => [$(c.fig.gstExemption), `exemption per person, ${c.year}`],
    html: () => ps('A second 40% tax that applies when money skips a generation, such as a gift to a grandchild. Each person has a separate exemption from it.', 'Assign that exemption to a trust once, and the trust’s growth is covered from then on. A spouse can’t inherit what you don’t use.'), see: ['dynasty'] },
  'gift-return': { find: 'gift tax returns?', t: 'Gift tax return', big: () => ['April 15', 'the year after the gift'],
    html: () => ps('Form 709. You file it for gifts over the yearly limit, and to assign generation-skipping exemption to a trust.', 'Filing usually doesn’t mean paying. It records how much of your exemption you’ve used. A complete return also starts a three-year limit on how long the IRS has to question the value.'), see: ['annual-gifts', 'flp', 'dynasty'] },
  'estate-return': { find: 'Form 706|estate tax return', t: 'Estate tax return', big: () => ['9 months', 'after the death, plus six more if asked for in time'],
    html: () => ps('Form 706. It’s where the executor lists what was owned, values it and works out the tax.', 'It’s also where choices are made, such as passing an unused exemption to a spouse or treating a trust as marital. Some of them are lost for good if the return is late or incomplete.'), see: ['portability', 'marital-trust', 'pay-over-time'] },
  'yearly-limit': { find: 'annual limit|annual gift limit|yearly gift limit|yearly limit(?=[^,]*gift)', t: 'Yearly gift limit', big: c => [$(c.fig.annualExclusion), `to each person, ${c.year}`],
    html: c => ps('What you can give any one person in a year without using exemption or filing a return. A married couple can give twice that.', 'Tuition and medical bills don’t count at all, as long as you pay the school or the provider directly.', later(c) && `For ${later(c).y} the limit is ${$(later(c).f.annualExclusion)}.`), see: ['annual-gifts', 'ilit'] },
  crummey: { find: 'Crummey notices?', t: 'Crummey notice', html: () => ps('A gift to a trust doesn’t usually qualify for the yearly limit, because nobody can use the money right away. This letter fixes that. It gives each beneficiary a short time, often 30 days, to withdraw their share.', 'They almost never do. Having the right is what counts. The name comes from a 1968 court case.'), see: ['ilit'] },
  'grantor-trust': { find: 'grantor trusts?', t: 'Grantor trust', html: () => ps('A trust that’s separate from you for estate tax, but still you for income tax. You pay the tax on what it earns, so it grows as if it were tax-free. Those tax payments aren’t treated as more gifts.', 'Selling an asset to one generally isn’t a taxable sale, because for income tax you’re dealing with yourself.'), see: ['idgt', 'slat', 'basis'] },
  afr: { find: 'IRS’s minimum rate', t: 'Minimum loan rate', big: c => [pct(c.rates.mid, 2), `on loans of 3 to 9 years, ${c.rateName}`],
    html: c => ps('The lowest interest you can charge family without the IRS treating part of the loan as a gift. The IRS sets it every month, and it depends on the length of the loan.') + sums([['Up to 3 years', pct(c.rates.short, 2)], ['Over 3 and up to 9 years', pct(c.rates.mid, 2)], ['Over 9 years', pct(c.rates.long, 2)]]), see: ['family-loan', 'idgt'] },
  'irs-rate': { find: '(?:section )?7520 rate|IRS rates?', t: 'The IRS rate', big: c => [pct(c.rates.r7520), c.rateName],
    html: () => ps('Officially the section 7520 rate. The IRS sets it every month and uses it to put a value today on payments or property that come later.', 'A high rate makes the gift smaller in a home trust. A low rate helps a GRAT or a charitable lead trust, because the assets have less to beat.'), see: ['grat', 'qprt', 'clat'] },
  qtip: { find: 'QTIP(?: election| treatment)?', t: 'QTIP election', html: () => ps('It stands for qualified terminable interest property. In plain terms: a marital trust where your spouse gets all the income for life, and you decide who comes next.', 'The executor makes the election on the estate tax return, and no tax is due until the survivor dies. Illinois allows a separate election of its own.'), see: ['marital-trust', 'credit-shelter'] },
  marital: { find: '(?:full |unlimited )?marital deduction', t: 'Marital deduction', html: () => ps('What you leave to a spouse who’s a U.S. citizen passes with no estate tax, whatever the amount. The tax isn’t erased. Whatever is left counts in the survivor’s estate.', 'It works for money left outright or in a marital trust that follows the rules. A spouse who isn’t a citizen uses a different trust, the QDOT.'), see: ['marital-trust', 'non-citizen-spouse'] },
  portability: { find: 'portability', t: 'Portability', html: () => ps('When one spouse dies without using all of their federal exemption, the survivor can keep the rest. The executor claims it on an estate tax return, even when no tax is due.', 'It doesn’t cover the generation-skipping exemption, and Illinois doesn’t allow it.'), see: ['portability', 'credit-shelter'] },
  support: { find: 'health, education, maintenance and support|health, education and support', t: 'Health, education, maintenance and support', html: () => ps('When a trust’s payments are limited to these, the person receiving them can even be the trustee, and the trust still isn’t counted in their estate.', 'A power to take money for any reason at all is different. That’s a general power, and it does count.'), see: ['credit-shelter', 'slat'] },
  'general-power': { find: 'general powers?(?: of appointment)?', t: 'General power of appointment', html: () => ps('The right to send trust property to yourself, your estate or your creditors. Whoever holds it at death is taxed as if they owned the property, even if they never used it.', 'That’s usually something to avoid. It’s useful on purpose when the holder has exemption to spare, because the property’s cost basis resets too.'), see: ['upstream', 'credit-shelter'] },
  'step-up': { find: '(?:second |new )?step-up(?: in (?:cost )?basis)?|(?:new |old )?cost basis|new basis', t: 'Cost basis and the step-up', big: c => [pct(GAIN_RATE[c.state], 2), `the most a long-term gain is taxed${c.state === 'IL' ? ' in Illinois' : ', before state tax'}`],
    html: c => ps('Cost basis is what you paid for something, and gain is measured from it. When you own an asset at death, its basis resets to its value that day. The gain up to then is never taxed.') + bars([{ n: '$5 million of stock bought for $500,000, sold by you', end: `${S(4.5e6 * GAIN_RATE[c.state])} tax`, segs: gainSegs(c, 4.5e6 * GAIN_RATE[c.state]) }, { n: 'Sold by your heirs right after your death', end: 'No tax', segs: [] }]) + ps('Assets you gave away keep your old basis. The IRS says the same of assets in most trusts outside your estate, a point now being argued in Tax Court.'), see: ['basis', 'upstream', 'ira-to-charity'] },
  'taxable-estate': { find: 'taxable estates?', t: 'Taxable estate', html: () => ps('Everything you own or control at death, at market value: house, accounts, business, and life insurance you own. Debts, final costs, and whatever goes to a spouse or charity come off.', 'Lifetime gifts over the yearly limit are added back at their value when you gave them. That’s why a gift mostly saves tax on the growth.'), see: ['flp', 'ilit', 'annual-gifts'] },
  'gains-tax': { find: 'capital gains? tax|gains tax', t: 'Capital gains tax', big: c => [pct(GAIN_RATE[c.state], 2), c.state === 'IL' ? 'at the top, in Illinois' : 'at the top, before state tax'],
    html: c => ps('The tax on what an asset gained while you owned it, due when you sell.') + sums([['Federal, top rate', '20%'], ['Net investment income tax', '3.8%'], c.state === 'IL' && ['Illinois income tax', '4.95%'], ['Together', pct(GAIN_RATE[c.state], 2), 'total']].filter(Boolean)), see: ['basis', 'crt'] },
  exemption: { find: 'exemptions?', t: 'Exemption', big: c => [$(c.fig.fedExemption), `per person, federal, ${c.year}`],
    html: c => ps('What each person can pass on, during life or at death, before the 40% federal tax starts. Gifts over the yearly limit use it up first, and your estate gets what’s left.', `It rises with inflation and has no expiry date.${later(c) ? ` For ${later(c).y} it’s ${exact(later(c).f.fedExemption)}.` : ''}`, `Illinois has its own, at ${$(c.fig.ilExemption)}. That one doesn’t rise with inflation, and a couple can’t share it.`), see: ['credit-shelter', 'portability', 'slat'] },
  discount: { find: 'valuation discounts?|discount', t: 'Valuation discount', html: () => ps('A share of a family partnership that you can’t control or easily sell is worth less than the same share of what’s inside it. An appraiser puts a number on the difference.') + bars([{ n: 'What moves to the family', end: '$8M', segs: [[8e6, 'heir', '']] }, { n: 'What counts, at a 30% discount', end: '$5.6M', segs: [[5.6e6, 'count', 'Counts'], [2.4e6, 'skip', 'Doesn’t']] }]) + ps('The IRS questions large discounts, and partnerships with no purpose besides saving tax.'), see: ['flp', 'idgt'] },
  trustee: { find: 'independent trustee|trustees?', t: 'Trustee', html: () => ps('The person or company that holds a trust’s assets and carries out its terms.', 'Who it is can change the tax. If you, or someone who benefits, can freely decide to pay themselves, the trust can count in their estate. A trustee with no stake in it can be given more freedom.'), see: ['slat', 'dynasty'] }
};

/* ================= How a number is figured ================= */
const years20 = (c) => grow(c.fig.fedExemption * (c.married ? 2 : 1), .025, 20);
const work = (c, est, ex) => { const t = estateTax(est, ex, c.state), over = Math.max(0, est - t.st - ex);
  return sums([['Estate', $(est)], c.state === 'IL' && ['Less the Illinois tax, which is deductible', '−' + $(t.st)], [`Less ${c.married ? 'two federal exemptions' : 'one federal exemption'}`, '−' + $(ex)], ['Taxed at 40%', $(over)], ['Federal estate tax', $(t.fed), 'line'], c.state === 'IL' && ['Illinois estate tax', $(t.st)], [c.state === 'IL' ? 'Both together' : 'Total', `${$(t.total)}${t.total ? `, ${pct(t.total / est, 0)} of the estate` : ''}`, 'total']].filter(Boolean)); };
export const SHEETS = {
  figured: { k: 'How it’s figured', t: 'The tax on your estate', big: c => { const t = estateTax(c.estate, c.fig.fedExemption * (c.married ? 2 : 1), c.state).total; return [t ? $(t) : 'No tax', 'if it were due today']; },
    html: c => { const X = c.fig.fedExemption * (c.married ? 2 : 1), end = grow(c.estate, c.growth - c.drag, 20);
      return `<h3>Today</h3>${work(c, c.estate, X)}<h3>In 20 years</h3>${work(c, end, years20(c))}` + ps(`The estate grows ${pct(c.growth - c.drag)} a year after income tax, and the exemption rises 2.5%. When an estate grows faster than its exemption, the tax grows faster than both.`, c.state === 'IL' && 'Illinois doesn’t let spouses share its exemption, so this counts one Illinois exemption, as if everything passes to the survivor first.'); }, see: ['credit-shelter', 'portability', 'annual-gifts'] },
  'next-dollar': { k: 'How it’s figured', t: 'Tax on the next dollar', big: c => [pct(marginal(c.state)), 'of every dollar added to the estate'],
    html: c => ps('Each example assumes the rest of the estate already uses up the exemption. Whatever the strategy moves is then worth the tax on the next dollar, not the average.') + (c.state === 'IL' ? sums([['Illinois, at its top rate', pct(.16 / 1.16)], ['Federal, 40% of what Illinois leaves', pct(.4 * (1 - .16 / 1.16))], ['Together', pct(marginal('IL')), 'total']]) + ps('The Illinois rate is 16% of what’s left after the Illinois tax itself, which comes to 13.8% of each dollar. Illinois has no gift tax, so a lifetime gift is counted on the federal side only.') : sums([['Federal', '40%'], ['State', 'None'], ['Together', '40%', 'total']])) + ps('An estate that stays under the exemption wouldn’t save these amounts.'), see: ['flp', 'grat', 'slat'] },
  illinois: { k: 'How it’s figured', t: 'The Illinois estate tax', big: () => ['29 cents', 'of each dollar in the first $1 million over $4 million'],
    html: c => `<ol class="xs"><li>Add up everything owned at death, plus taxable gifts made during life. At ${$(c.fig.ilExemption)} or less, nothing is due.</li><li>Above that, the tax comes from an old federal table that Illinois still uses. It’s worked on the whole estate, not just the part over ${$(c.fig.ilExemption)}.</li><li>The tax is deducted in working out the tax, so it has to be solved in a loop. The Attorney General’s office has a calculator for it.</li><li>If some property is in another state, Illinois charges only its share.</li></ol>`
      + bars([5e6, 8e6, 12e6, 20e6].map(v => ({ n: `${$(v)} estate`, end: `${S(ilTax(v))}, or ${pct(ilTax(v) / v)}`, segs: [[ilTax(v), 'st', '']] }))) + ps('Anything left to a spouse isn’t taxed at the first death. But spouses can’t share the exemption, so the first one is lost unless a trust uses it.'), see: ['credit-shelter', 'disclaimer-trust', 'moving'] },
  'state-estate': { k: 'How it’s figured', t: 'State estate tax', html: () => ps('It works like the federal tax, on a separate return with the state’s own exemption and rates. It’s based on where you lived, and on real estate you owned in that state wherever you lived.', 'An estate can owe state tax and no federal tax. When it owes both, the state tax is deductible on the federal return, so each state dollar really costs about 60 cents.', 'Only a few of these states let a survivor use a spouse’s leftover exemption.'), see: ['credit-shelter', 'moving'] },
  inheritance: { k: 'How it’s figured', t: 'Inheritance tax', html: () => ps('An estate tax is charged on everything a person leaves. An inheritance tax is charged on what each person receives, and the rate depends on how they’re related.', 'Spouses are exempt everywhere, and children usually pay little or nothing. Nieces, nephews and friends pay the most.', 'It follows where the person who died lived, or where the real estate is, not where the heir lives.'), see: ['annual-gifts', 'moving'] }
};

/* ================= Recent rulings, in the order of LAW in js/reference.js ================= */
const ADVISER = ['The Tax Adviser, November 2026', 'https://www.thetaxadviser.com/issues/2026/nov/recent-developments-in-estate-planning-2026/'];
const KATTEN = ['Katten, case law update', 'https://katten.com/insights/advisories/select-federal-caselaw-updates-1'];
const KATTEN_PLAN = ['Katten, planning for the rest of 2026 and into 2027', 'https://katten.com/insights/advisories/planning-considerations-for-the-rest-of-2026-and-into-2027'];
export const RULINGS = [
  { t: 'Estate of Fields', happened: ['About $17 million of assets went into a family partnership shortly before the owner died. The estate said it was for asset management, protection from elder abuse and an easier power of attorney.', 'The Tax Court didn’t accept those reasons, and on June 8, 2026 the Fifth Circuit agreed. The assets were taxed as if the partnership didn’t exist, with a 20% penalty on top.'], means: ['A partnership has to be set up early, for reasons that would make sense without the tax.', 'Relying on professional advice wasn’t enough, by itself, to avoid the penalty.'], see: ['flp'], src: ADVISER },
  { t: 'Annuity trusts and listed transactions', happened: ['On July 9, 2026 the IRS made one use of charitable remainder annuity trusts a listed transaction, which is its label for a tax shelter.', 'The pattern: appreciated property goes into the trust, the trust sells it and buys an annuity, and the person paid treats most of the money as tax-free.'], means: ['People who took part, and their advisers, have to report it.', 'The rule is aimed at this pattern, not at charitable remainder trusts in general. In those, the gain is spread over the payments, not erased.'], see: ['crt'], src: ADVISER },
  { t: 'Elcan v. Commissioner', happened: ['A grantor swapped promissory notes into GRATs, then used those notes to make the yearly payments.', 'The IRS says paying with notes breaks the rules and undoes the trust from the start, which would make the whole transfer a taxable gift. The family says canceling a note the trust already owned is different from paying with a new one. The case is still open.'], means: ['Paying in cash, or in the trust’s own assets, avoids the question.', 'Make each payment on time. The IRS looks at the mechanics, not just the plan.'], see: ['grat'], src: KATTEN },
  { t: 'Belmont Investments v. Commissioner', happened: ['When someone dies, the IRS says assets in a grantor trust outside their estate keep their old cost basis. It said so in a 2023 ruling.', 'A family partnership took the opposite position after both spouses died, and told the IRS so on its return. The IRS says about $21 million of tax was underpaid. The case was filed in October 2025 and is testing that ruling.'], means: ['Until a court decides, plan as if there’s no step-up.', 'Trading cash for low-basis assets before death reaches the same result without the argument.'], see: ['basis', 'idgt'], src: KATTEN_PLAN },
  { t: 'Estate of Spenlinhauer', happened: ['A mother deeded her house to her son for a note and kept living there. At 95, a few months before she died, the note was changed to cancel whatever was left at her death.', 'In December 2025 the Tax Court found no records of payments and no real debt, and taxed the house in her estate. The estate tax return was also filed nearly 11 years late, and the son was held personally liable.'], means: ['A family loan has to look like a loan: written terms, payments and records.', 'Choices made on a late return can be lost.', 'An executor who hands out the assets before the tax is settled can owe it personally.'], see: ['family-loan', 'self-canceling-note'], src: KATTEN },
  { t: 'Higher exemptions', big: c => [$(c.fig.fedExemption), `per person, ${c.year}`], happened: ['The federal exemption no longer has an expiry date, and it rises with inflation each year. Illinois stays where it is.'], means: ['Older wills often say “put the full exemption in the trust.” With today’s numbers that can leave little or nothing outright for the spouse.', 'In Illinois, the same wording can cause state tax at the first death.', 'Below the exemption, a step-up in basis is often worth more than moving growth out.'], see: ['credit-shelter', 'basis'], src: KATTEN_PLAN }
];
