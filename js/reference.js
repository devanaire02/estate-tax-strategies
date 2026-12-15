// State taxes and recent law. Reviewed each December; the page shows the date below.
export const STATES_CHECKED = '2026-12-14';
export const STATES_SOURCE = { text: 'Tax Foundation, state estate and inheritance taxes as of October 1, 2026', url: 'https://taxfoundation.org/data/all/state/estate-inheritance-taxes/' };
// est: [exemption, lowest rate %, highest rate %]   inh: [lowest %, highest %, what's exempt]
export const STATES = {
  CT: { n: 'Connecticut', est: [15e6, 12, 12], note: 'Matches the federal exemption, and also taxes lifetime gifts.' },
  HI: { n: 'Hawaii', est: [5.49e6, 10, 20] },
  IL: { n: 'Illinois', est: [4e6, 0.8, 16], note: 'Not indexed for inflation, and spouses can’t share it. Passing $4 million brings the whole estate into the calculation.' },
  ME: { n: 'Maine', est: [7.16e6, 8, 12] },
  MD: { n: 'Maryland', est: [5e6, 0.8, 16], inh: [0, 10, 'Close family is exempt. Others owe above $1,000'], note: 'The only state with both taxes.' },
  MA: { n: 'Massachusetts', est: [2e6, 0.8, 16] },
  MN: { n: 'Minnesota', est: [3e6, 13, 16] },
  NY: { n: 'New York', est: [7.35e6, 3.06, 16], note: 'Estates more than 5% over the exemption lose it entirely.' },
  OR: { n: 'Oregon', est: [1e6, 10, 16], note: 'The lowest exemption in the country.' },
  RI: { n: 'Rhode Island', est: [1838056, 0.8, 16] },
  VT: { n: 'Vermont', est: [5e6, 16, 16] },
  WA: { n: 'Washington', est: [3e6, 10, 20], note: 'New exemption and rates took effect July 1, 2026.' },
  DC: { n: 'District of Columbia', est: [4988400, 11.2, 16] },
  KY: { n: 'Kentucky', inh: [0, 16, 'Close family is exempt. Others owe above small amounts'] },
  NE: { n: 'Nebraska', inh: [0, 15, 'Close family is exempt up to $100,000 each'] },
  NJ: { n: 'New Jersey', inh: [0, 16, 'Spouses, children and parents are exempt'] },
  PA: { n: 'Pennsylvania', inh: [0, 15, 'Spouses are exempt. Children pay a lower rate than others'] }
};
export const TILES = { AK: [0, 0], ME: [10, 0], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], WI: [6, 2], MI: [7, 2], NY: [8, 2], RI: [9, 2], MA: [10, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };

export const LAW = [
  { when: 'June 2026', what: 'A last-minute family partnership failed', text: 'Estate of Fields: the Fifth Circuit taxed the partnership’s assets at full value. They went in shortly before death, and the court rejected the reasons given besides tax.', to: 'flp' },
  { when: 'July 2026', what: 'Some charitable annuity trusts are now listed tax shelters', text: 'Final rules cover charitable remainder annuity trusts that buy an annuity and claim the gain disappears. Ordinary remainder trusts aren’t affected.', to: 'crt' },
  { when: 'Pending', what: 'Can a GRAT pay you with a note?', text: 'In Elcan v. Commissioner the IRS says annuity payments made with notes break the rules. Paying in cash or assets avoids the question.', to: 'grat' },
  { when: 'Pending', what: 'Do trust assets get a step-up?', text: 'Belmont Investments challenges the IRS’s position that assets in a grantor trust outside the estate keep their old cost basis.', to: 'basis' },
  { when: 'December 2025', what: 'A note with no real debt behind it', text: 'Estate of Spenlinhauer: a house transferred for a self-canceling note was taxed in the estate, because the debt wasn’t documented.', to: 'family-loan' },
  { when: '2026 and 2027', what: 'Higher exemptions, with no expiry date', text: 'The federal exemption is $15 million per person for 2026 and $15.48 million for 2027. Illinois stays at $4 million.', to: 'credit-shelter' }
];
export const SOURCES = [
  ['Federal exemption, gift limit and caps', 'IRS Rev. Proc. 2025-32 (2026) and Rev. Proc. 2026-35 (2027)', 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf'],
  ['Section 7520 and minimum loan rates', 'IRS, published monthly', 'https://www.irs.gov/businesses/small-businesses-self-employed/section-7520-interest-rates'],
  ['Life tables, for the private annuity', 'IRS actuarial tables (2010CM)', 'https://www.irs.gov/retirement-plans/actuarial-tables'],
  ['Illinois estate tax', 'Illinois Attorney General, estate tax fact sheet', 'https://illinoisattorneygeneral.gov/Page-Attachments/EstateTaxInstructionFactSheet.pdf'],
  ['Other states', 'Tax Foundation, October 2026', 'https://taxfoundation.org/data/all/state/estate-inheritance-taxes/'],
  ['Recent cases', 'The Tax Adviser, November 2026', 'https://www.thetaxadviser.com/issues/2026/nov/recent-developments-in-estate-planning-2026/']
];
