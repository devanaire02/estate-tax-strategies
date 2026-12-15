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
| State exemptions and rates, recent rulings | `js/reference.js` | By hand. Check once a year |

The page carries a built-in copy of the first two, so it still works when a source can't be reached. A pulled figure outside a sensible range is ignored.

## Files

- `js/engine.js`: the math for every strategy. No page code.
- `js/strategies.js`: the words, steps and sliders for each strategy.
- `js/explain.js`: the longer explanations: the back of each card, the terms, the rulings and how numbers are figured.
- `js/panels.js`: the turning card and the side drawer.
- `js/stage.js`: draws the picture. `js/app.js`: runs the page.
- `js/figures.js`: yearly figures and rates. `js/reference.js`: states, rulings, sources.
- `css/site.css`: the look. Every color is a token in the first block.

There is no build step. Edit, test, push to `main`.

## Tests

```
node tests/engine.test.mjs
python3 -m unittest tests/test_rates.py
node tests/check.mjs
node tests/check.mjs --url https://devanaire02.github.io/estate-tax-strategies/
```

`check.mjs` uses Playwright. It steps through every strategy, card and drawer at six window sizes and looks for errors, unexpected requests and text that runs over.

Educational illustration. Not tax or investment advice.
