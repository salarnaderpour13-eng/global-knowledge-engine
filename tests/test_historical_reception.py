import unittest
from gke.historical_reception import make_reception_record, validate_reception_record

class HistoricalReceptionTests(unittest.TestCase):
    def test_unknown_is_valid_without_claiming_reception(self):
        r = make_reception_record(document_id="work:1")
        self.assertTrue(r["schema_validation"]["valid"])
        self.assertEqual(r["historical_reception_status"], "unknown")

    def test_non_unknown_requires_community_and_evidence(self):
        r = {"historical_reception_status": "accepted_or_authoritative"}
        result = validate_reception_record(r)
        self.assertIn("reception_status_requires_evidence", result["errors"])
        self.assertIn("reception_community_required", result["errors"])

    def test_year_zero_and_reversed_interval_rejected(self):
        result = validate_reception_record({"historical_year_start": 0, "historical_year_end": -2})
        self.assertIn("year_zero_is_invalid", result["errors"])
        self.assertIn("historical_date_interval_reversed", result["errors"])

if __name__ == "__main__": unittest.main()
