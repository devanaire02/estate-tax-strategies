// Checks how the state figures are read and shown. Run: node tests/states.test.mjs
// Add --live to also compare the built-in copy with the published file.
import { STATES, FIGURES, mergeStates } from '../js/figures.js';
import { STATE_IDS, stateIn } from '../js/reference.js';
let bad = 0; const copy = v => JSON.parse(JSON.stringify(v)), start = copy(STATES);
const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`}`); };
const reset = () => Object.assign(STATES, copy(start));
// gives the page a file in which one state differs, and says whether it was taken
const give = (k, change) => { reset(); const s = copy(start[k]); s.checked = '2027-04-06'; change(s); const hit = mergeStates({ states: { [k]: s } }), same = JSON.stringify(STATES) === JSON.stringify(start); if (hit === same) { bad++; console.log(`FAIL ${k}: says ${hit}, but the figures ${same ? 'did not change' : 'changed'}`); } return hit; };

console.log('The page and the figures cover the same states');
is('states', [...STATE_IDS].sort(), Object.keys(STATES).sort()); is('twelve and D.C. have an estate tax', STATE_IDS.filter(k => STATES[k].estate).length, 13); is('five have an inheritance tax', STATE_IDS.filter(k => STATES[k].inherit).length, 5);

console.log('By year');
const est = (k, y) => stateIn(k, y).est;
is('New York 2026', est('NY', 2026), [7350000, 3.06, 16, 2026]); is('New York 2027', est('NY', 2027), [7590000, 3.06, 16, 2027]);
is('Connecticut 2027 is the federal amount', est('CT', 2027)[0], FIGURES[2027].fedExemption);
is('D.C. 2026', est('DC', 2026), [4988400, 11.2, 16, 2026]); is('D.C. 2027: the 11.2% bracket ends below the exemption', est('DC', 2027), [5122000, 12, 16, 2027]);
is('Maine 2027 is not published: the 2026 amount, marked 2026', est('ME', 2027), [7160000, 8, 12, 2026]); is('Oregon is not indexed', est('OR', 2027), [1e6, 10, 16, 2027]);
is('Illinois matches the walk-throughs', est('IL', 2026)[0], FIGURES[2026].ilExemption); is('Maryland inheritance', stateIn('MD', 2026).inh.slice(0, 2), [0, 10]);

console.log('A newer file');
is('a new year is taken', give('ME', s => { s.estate.byYear[2027] = 7390000; }), true); is('and shown', est('ME', 2027), [7390000, 8, 12, 2027]); is('with its date', stateIn('ME', 2027).checked, '2027-04-06');
is('the monthly check alone is enough', give('NY', s => { s.checked = start.NY.checked; s.estate.checked = '2027-11-05'; s.estate.byYear[2028] = 7800000; }), true);
is('an amount that goes missing keeps the one on file', give('NY', s => { s.estate.byYear[2027] = null; }) && STATES.NY.estate.byYear[2027], 7590000);
is('Nebraska’s words follow its figures', give('NE', s => { s.inherit.children[0][0] = 150000; }) && /150,000/.test(stateIn('NE', 2026).inh[2]), true);

console.log('What is left alone');
is('an older file', give('NY', s => { s.checked = '2025-01-01'; s.estate.checked = '2025-01-01'; s.estate.byYear[2027] = 1e6; }), false);
is('a different way of figuring the tax', give('NY', s => { s.estate.method = 'excess'; }), false); is('a tax that is dropped', give('MD', s => { delete s.inherit; }), false); is('a tax that is added', give('ME', s => { s.inherit = copy(start.MD.inherit); s.inheritSource = copy(start.MD.inheritSource); }), false);
is('an amount out of range', give('NY', s => { s.estate.byYear[2027] = 759; }), false); is('an amount in words', give('NY', s => { s.estate.byYear[2027] = '7590000'; }), false); is('an empty table', give('NY', s => { s.estate.table = []; }), false);
is('brackets out of order', give('NY', s => { s.estate.table.reverse(); }), false); is('code in a source', give('NY', s => { s.estate.source.t = '<img src=x>'; }), false); is('a link that isn’t https', give('NY', s => { s.estate.source.u = 'javascript:alert(1)'; }), false);
reset(); for (const f of [null, {}, { states: null }, { states: { NY: null } }, { states: { XX: start.NY } }, []]) is(`file ${JSON.stringify(f).slice(0, 30)}`, mergeStates(f), false);
{ const f = { states: copy(start) }; f.states.NY.estate.byYear[2027] = 5; f.states.ME.checked = '2027-04-06'; f.states.ME.estate.byYear[2027] = 7390000; mergeStates(f); is('one bad state doesn’t hold back the rest', [est('NY', 2027)[0], est('ME', 2027)[0]], [7590000, 7390000]); reset(); }

if (process.argv.includes('--live')) { console.log('The published file'); const f = await (await fetch('https://devanaire02.github.io/figures/states.json')).json(); is('has the same states with a tax', Object.keys(f.states).filter(k => f.states[k].tax.length).sort(), [...STATE_IDS].sort()); reset(); mergeStates(f); const figures = o => JSON.parse(JSON.stringify(o, (k, v) => k === 'checked' ? undefined : v)); is('same figures as the built-in copy (dates aside)', figures(STATES), figures(start)); reset(); }
console.log(bad ? `\n${bad} FAILED` : '\nAll passed'); process.exit(bad ? 1 : 0);
