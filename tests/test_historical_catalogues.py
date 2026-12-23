import unittest
from gke.historical_catalogues import parse_historical_date

class HistoricalDateTests(unittest.TestCase):
    def test_bce_year_has_negative_value_and_no_year_zero(self):
        d=parse_historical_date('300 BCE')
        self.assertEqual(d['date_start_year'],-300)
        self.assertNotEqual(d['date_start_year'],0)
        self.assertEqual(d['date_era'],'BCE')
    def test_bce_century_interval(self):
        d=parse_historical_date('3rd century BCE')
        self.assertEqual((d['date_start_year'],d['date_end_year']),(-300,-201))
        self.assertEqual(d['date_precision'],'century')
    def test_range_and_approximation_are_preserved(self):
        d=parse_historical_date('ca. 400-300 BCE')
        self.assertEqual((d['date_start_year'],d['date_end_year']),(-400,-300))
        self.assertTrue(d['date_approximate'])
        self.assertEqual(d['date_expression'],'ca. 400-300 BCE')
    def test_bce_range_with_era_after_each_endpoint(self):
        d=parse_historical_date('300 BCE to 200 BCE')
        self.assertEqual((d['date_start_year'],d['date_end_year']),(-300,-200))
        self.assertEqual(d['date_era'],'BCE')
    def test_signed_bce_range_from_marc(self):
        d=parse_historical_date('-0044 to -0040')
        self.assertEqual((d['date_start_year'],d['date_end_year']),(-44,-40))
        self.assertEqual(d['date_era'],'BCE')
    def test_iso_date_does_not_treat_month_or_day_as_years(self):
        d=parse_historical_date('2010-07-27')
        self.assertEqual((d['date_start_year'],d['date_end_year']),(2010,2010))
        self.assertEqual(d['date_precision'],'day')
    def test_year_zero_placeholder_is_not_a_real_date(self):
        d=parse_historical_date('0000-01-01')
        self.assertIsNone(d['date_start_year'])
        self.assertEqual(d['date_precision'],'invalid_or_unknown')
    def test_unknown_date_is_not_invented(self):
        d=parse_historical_date('undated')
        self.assertIsNone(d['date_start_year'])
        self.assertEqual(d['date_precision'],'unparsed')

if __name__=='__main__': unittest.main()
