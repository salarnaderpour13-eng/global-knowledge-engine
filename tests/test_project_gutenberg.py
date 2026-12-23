import unittest
from gke.historical_catalogues import parse_historical_date

class ProjectGutenbergDateSemanticsTests(unittest.TestCase):
    def test_digital_release_date_parses_as_ce(self):
        d = parse_historical_date('1971-12-01')
        self.assertEqual(d['date_start_year'], 1971)
        self.assertEqual(d['date_precision'], 'day')

    def test_bce_original_work_date_is_not_inferred_from_release_date(self):
        # A Gutenberg digital release date is not a work-composition date.
        d = parse_historical_date('2020-01-01')
        self.assertEqual(d['date_start_year'], 2020)
        self.assertNotEqual(d['date_era'], 'BCE')

if __name__ == '__main__':
    unittest.main()
