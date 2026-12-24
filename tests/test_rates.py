"""Checks the rate reader against text from the December 2026 ruling. Run: python -m unittest discover -s tests"""
import sys, pathlib, unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'pipeline'))
import rates

RULING = """Table 1 contains the short-term, mid-
term, and long-term applicable federal rates
                      REV. RUL. 2026-24 TABLE 1
           Applicable Federal Rates (AFR) for December 2026
                              Short-term
AFR          4.60%       4.55%            4.52%     4.51%
120% AFR     5.53%       5.46%            5.42%     5.40%
                               Mid-term
AFR          4.92%       4.86%            4.83%     4.81%
120% AFR     5.91%       5.83%            5.79%     5.76%
                              Long-term
AFR          5.36%       5.29%            5.26%     5.23%
                             REV. RUL. 2026-24 TABLE 2
    Mid-term
    adjusted AFR        3.72%       3.69%          3.67%          3.66%
"""
PAGE = '<table><tr><th>Valuation month</th><th>120%</th><th>7520</th><th>Ruling</th></tr><tr><td>December 2026</td><td>5.91</td><td>6.0</td><td><a href="x">Rev. Rul. 2026-24</a></td></tr><tr><td>July&nbsp;2026</td><td>5.23</td><td>5.2</td><td>Rev. Rul 2026-12</td></tr></table>'

class T(unittest.TestCase):
    def test_ruling(self):
        self.assertEqual(rates.parse_ruling(RULING), {'month': '2026-12', 'short': 4.60, 'mid': 4.92, 'mid120': 5.91, 'long': 5.36})
    def test_page(self):
        r = rates.parse_page(PAGE)
        self.assertEqual([x['month'] for x in r], ['2026-07', '2026-12'])
        self.assertEqual(r[1], {'month': '2026-12', 'mid120': 5.91, 'r7520': 6.0, 'ruling': '2026-24'})
    def test_ruling_typed_with_two_dashes(self):
        for typed in ('2027--2', '2027-2', '2027 \u2013 2'):
            r = rates.parse_page(PAGE.replace('December 2026', 'January 2027').replace('2026-24', typed))
            self.assertEqual((r[-1]['month'], r[-1]['ruling']), ('2027-01', '2027-2'))
    def test_checks(self):
        row, rul = rates.parse_page(PAGE)[1], rates.parse_ruling(RULING)
        self.assertEqual(rates.check(row, rul, None), [])
        self.assertTrue(rates.check({**row, 'r7520': 5.8}, rul, None))
        self.assertTrue(rates.check(row, {**rul, 'month': '2026-11'}, None))
        self.assertTrue(rates.check(row, rul, {'short': 1, 'mid': 1, 'long': 1}))

if __name__ == '__main__':
    unittest.main()
