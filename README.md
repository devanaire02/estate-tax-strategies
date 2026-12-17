# Estate Tax Strategies

An A.A.I. Research Intelligence guide to 27 ways to reduce or plan for estate tax: 15 worked step by step, 12 in brief.

**Open it:** https://devanaire02.github.io/estate-tax-strategies/

Link straight to a walk-through, to one step of it, or to a card already turned over: `#walk-throughs/flp`, `#walk-throughs/flp/4` or `#more/upstream`.

## Presenting

| Key | What it does |
| --- | --- |
| → Space Page Down | Next step |
| ← Page Up | Previous step |
| F | Every step at once (Full view) |
| P | Present, full window |
| Esc | Leave Full view or Present. Closes a card or the side drawer first |

On **More strategies**, click a card to turn it over. → and ← go to the next and previous card; Page Down reads to the bottom of a card first, then moves on. Dotted words, "Why it matters" and "How this tax is figured" open the side drawer. It works during Present too, and the steps wait until it's closed.

**Changing the amounts.** On Your estate, click the dollar amount and type any size from $1 million to $1 billion (`25`, `12.5 million` and `8,500,000` all work), click its arrow for common sizes, or use the slider. In a walk-through, the number beside each slider can be typed over. Press Enter to apply, Esc to undo.

## Where the numbers come from

| What | Where | Updates |
| --- | --- | --- |
| Exemptions, annual gift limit | The shared [figures file](https://devanaire02.github.io/figures/figures.json) | When that file is updated each December |
| IRS section 7520 rate and applicable federal rates | `data/rates.json`, from irs.gov | By itself, every month (`.github/workflows/rates.yml`) |
| Non-citizen spouse gift limit, special-use and installment caps | `CAPS` in `js/figures.js` | By hand, each December, from the IRS's yearly Rev. Proc. |
| State exemptions, rates, sources and dates | The shared [state file](https://devanaire02.github.io/figures/states.json), also read by Estate Plan, Connected | Checked every month; New York and Connecticut add new years by themselves. The other states change at the quarterly "State tax review" in the [figures project](https://github.com/devanaire02/figures) |
| Recent rulings, and the sentence about each state | `js/reference.js` | By hand. Check once a year |

The page carries a built-in copy of everything it pulls, so it still works when a source can't be reached. A pulled figure outside a sensible range is ignored.

The States tab follows the year in "Figures". Where a state hasn't published that year, it shows the latest amount and says which year it's for. A state that adds or drops a tax, or changes how it figures one, is left as it was until this page is changed too. So is the Illinois calculation itself, in `js/engine.js`.

`node tools/make-states.mjs` refreshes the built-in copy of the state figures, `js/states.js`. Once a year is enough.

## Files

- `js/engine.js`: the math for every strategy. No page code.
- `js/strategies.js`: the words, steps and sliders for each strategy.
- `js/explain.js`: the longer explanations: the back of each card, the terms, the rulings and how numbers are figured.
- `js/panels.js`: the turning card and the side drawer.
- `js/stage.js`: the picture. Who holds what, as stacks of slabs either side of one line, and how the slabs move from one step to the next.
- `js/slabs.js`: what a slab is made of: its colors, light, shadow and edges.
- `js/walk.js`: puts a strategy's picture on the page, one step at a time, or all at once for Full view and paper.
- `js/glyphs.js`: the small pictures on Your estate and in the keys. `js/app.js`: runs the page.
- `js/figures.js`: yearly figures and rates, and how the published files are read. `js/states.js`: the built-in state figures. `js/reference.js`: what the page says about each state, rulings, sources.
- `css/site.css`: the look. Every color is a token in the first block. `css/fonts.css`: Newsreader and Archivo, built in.

The site itself has no build step. `node tools/build.mjs` joins everything into `Estate Tax Strategies.html`, one file that opens with a double-click.

## The picture

Money is solid. Each picture says what one slab is worth. One upright line is the edge of the taxable estate: inside it on the left, in shade, outside it on the right, in the light. A move is slabs lifting off one stack and crossing, and they change color as they pass the line.

| Slab or mark | Means |
| --- | --- |
| Gold | The family's. Lighter gold is growth |
| Grey | What the estate tax still counts. Lighter grey is growth that still counts |
| Black (ivory on the dark band) | State tax |
| Copper | Federal tax |
| Dashed gold outline | Moved without using exemption |
| Dashed grey outline | A promise to pay, such as a note |
| White with dots | Charity |
| Faint outline | Where slabs used to be |
| Fine gold line, dots at its ends | A right or a promise between two people or trusts. Nothing moves |

Every person or trust keeps its own spot from the first step to the last. Slabs move only on a click or a key, except once on the opening. A step finishes before the next can start, and Back plays the same move in reverse. If an amount grows a lot, the view pulls back once, so a slab looks smaller but is worth the same.

The words and the big numbers sit in the dark band under the picture. If a file doesn't arrive, the page tries again by itself, up to three times.

## Tests

```
node tests/engine.test.mjs
node tests/states.test.mjs --live
python3 -m unittest tests/test_rates.py
node tests/check.mjs
node tests/check.mjs --url https://devanaire02.github.io/estate-tax-strategies/
```

`check.mjs` uses Playwright. It steps through every strategy, card and drawer at six window sizes (1918×1430, 1920×1030 and 1366×768, each also at 150% zoom) and looks for errors, unexpected requests, words on top of each other or past the dark band, and anything that has to scroll in Present. It also tries 29 estate sizes, married and single, with and without Illinois tax. `--size half` runs one size, `--size rest` everything else, and `--shots DIR` saves pictures.

Educational illustration. Not tax or investment advice.
