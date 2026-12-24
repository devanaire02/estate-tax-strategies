"""Pull the month's IRS rates (section 7520 rate and applicable federal rates) into data/rates.json.

Sources, both on irs.gov:
  1. The section 7520 page: one table row per month with 120% of the mid-term AFR, the 7520 rate and the ruling.
  2. That month's revenue ruling (PDF), Table 1: short, mid and long-term AFRs, annual compounding.

Nothing is written unless every check passes, so a bad read leaves last month's rates in place:
  - the 7520 rate must equal 120% of the mid-term AFR rounded to the nearest 0.2%
  - the ruling must name the same month, and its 120% mid-term figure must match the table's
  - rates must be in a sensible range and not jump more than 2 points from the last saved month

Run: python pipeline/rates.py            (needs pdftotext: apt-get install poppler-utils)
"""
import datetime as dt, html, json, pathlib, re, subprocess, sys, tempfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'rates.json'
PAGE = 'https://www.irs.gov/businesses/small-businesses-self-employed/section-7520-interest-rates'
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
UA = {'User-Agent': 'Mozilla/5.0 (compatible; rates-refresh/1.0)'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def parse_page(text):
    """Rows of the 7520 table, oldest first: [{month:'2026-12', mid120:5.91, r7520:6.0, ruling:'2026-24'}]"""
    rows = []
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', text, re.S | re.I):
        cells = [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', c))).strip() for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, re.S | re.I)]
        if len(cells) < 4:
            continue
        m = re.match(r'(%s)\s+(20\d\d)$' % '|'.join(MONTHS), cells[0])
        r = re.search(r'(20\d\d)\s*[-\u2010-\u2015]+\s*(\d+)', cells[3])  # the IRS sometimes types two dashes, as in 2027--2
        try:
            mid, rate = float(cells[1].strip('% ')), float(cells[2].strip('% '))
        except ValueError:
            continue
        if m and r:
            rows.append({'month': f'{m[2]}-{MONTHS.index(m[1]) + 1:02d}', 'mid120': mid, 'r7520': rate, 'ruling': f'{r[1]}-{int(r[2])}'})
    return sorted(rows, key=lambda x: x['month'])


def parse_ruling(text):
    """Annual-compounding AFRs from Table 1 of the ruling."""
    table = text.split('TABLE 2')[0]
    head = re.search(r'Applicable Federal Rates \(AFR\) for (\w+) (20\d\d)', table)
    if not head:
        raise ValueError('ruling: no Table 1 heading')
    out = {'month': f'{head[2]}-{MONTHS.index(head[1]) + 1:02d}'}
    for key, name in (('short', 'Short-term'), ('mid', 'Mid-term'), ('long', 'Long-term')):
        # the names also appear in the opening paragraph, so start after the Table 1 heading
        block = re.search(name + r'\s*\n(.*?)(?=Mid-term\s*\n|Long-term\s*\n|\Z)', table[head.end():], re.S)
        out[key] = float(re.search(r'^\s*AFR\s+([\d.]+)%', block[1], re.M)[1])
        if key == 'mid':
            out['mid120'] = float(re.search(r'120% AFR\s+([\d.]+)%', block[1])[1])
    return out


def check(row, rul, last):
    errs = []
    if abs(round(row['mid120'] / 0.2) * 0.2 - row['r7520']) > 1e-6:
        errs.append(f"7520 rate {row['r7520']} isn't {row['mid120']} rounded to the nearest 0.2")
    if rul['month'] != row['month']:
        errs.append(f"ruling is for {rul['month']}, table row is {row['month']}")
    if abs(rul['mid120'] - row['mid120']) > 0.005:
        errs.append(f"120% mid-term differs: {rul['mid120']} and {row['mid120']}")
    for k in ('short', 'mid', 'long'):
        if not 0.1 <= rul[k] <= 15:
            errs.append(f'{k} AFR out of range: {rul[k]}')
        if last and abs(rul[k] - last[k]) > 2:
            errs.append(f'{k} AFR jumped from {last[k]} to {rul[k]}')
    return errs


def ruling_text(number):
    y, n = number.split('-')
    pdf = get(f'https://www.irs.gov/pub/irs-drop/rr-{y[2:]}-{int(n):02d}.pdf')
    with tempfile.NamedTemporaryFile(suffix='.pdf') as f:
        f.write(pdf); f.flush()
        return subprocess.run(['pdftotext', '-layout', f.name, '-'], check=True, capture_output=True, text=True).stdout


def main():
    saved = json.loads(OUT.read_text()) if OUT.exists() else {'months': {}}
    today = dt.date.today().strftime('%Y-%m')
    # The IRS posts next month's rates around the 20th. Save every month listed; the page picks the one in effect.
    rows = [r for r in parse_page(get(PAGE).decode('utf-8', 'replace')) if r['month'] >= max(min(saved['months'], default='0'), '2026-10')]
    if not rows:
        sys.exit('No usable rows on the IRS page; keeping the saved rates.')
    changed = False
    for row in rows:
        if row['month'] in saved['months']:
            continue
        rul = parse_ruling(ruling_text(row['ruling']))
        prior = [m for m in sorted(saved['months']) if m < row['month']]
        errs = check(row, rul, saved['months'][prior[-1]] if prior else None)
        if errs:
            sys.exit(f"{row['month']}: not saved. " + '; '.join(errs))
        saved['months'][row['month']] = {'r7520': row['r7520'], 'mid120': row['mid120'], 'short': rul['short'], 'mid': rul['mid'], 'long': rul['long'], 'ruling': 'Rev. Rul. ' + row['ruling']}
        changed = True
        print('added', row['month'], saved['months'][row['month']])
    saved['about'] = 'IRS section 7520 rate and applicable federal rates (annual compounding), percent, by month. Source: irs.gov.'
    saved['lastChecked'] = dt.date.today().isoformat()
    OUT.write_text(json.dumps(saved, indent=1) + '\n')
    print('in effect:', today, saved['months'].get(today), '' if changed else '(nothing new)')


if __name__ == '__main__':
    main()
