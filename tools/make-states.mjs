/* Refreshes the built-in copy of the state figures, js/states.js, from the published file.
   The page reads the published file by itself. This copy is for when it can't. Run it once a year: node tools/make-states.mjs */
import { writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const from = 'https://devanaire02.github.io/figures/states.json', to = join(dirname(fileURLToPath(import.meta.url)), '../js/states.js');
const r = await fetch(from); if (!r.ok) throw new Error(`${from}: ${r.status}`); const file = await r.json();
const taxed = Object.entries(file.states).filter(([, s]) => s.tax.length).map(([k, { income, ...s }]) => `  ${k}: ${JSON.stringify(s)}`);   // income tax isn't used here
writeFileSync(to, `// The built-in copy of the shared state figures, as of ${file.updated}. Made by tools/make-states.mjs. Don’t edit by hand.\n// What each field means: https://github.com/devanaire02/figures\nexport const STATES = {\n${taxed.join(',\n')}\n};\n`);
console.log(`${taxed.length} states, as of ${file.updated}`);
