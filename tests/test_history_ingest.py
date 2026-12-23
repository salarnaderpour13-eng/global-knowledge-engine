import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from gke import history_ingest

class HistoryIngestTests(unittest.TestCase):
    def test_year_discovery_does_not_assume_lower_bound(self):
        with patch.object(history_ingest, "_request", return_value={"group_by": [{"key": "1650"}, {"key": "2024"}, {"key": "unknown"}]}):
            self.assertEqual(history_ingest.discover_years(), [1650, 2024])

    def test_checkpoint_stops_after_page_limit(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            with patch.object(history_ingest, "RAW_DIR", root / "raw"), patch.object(history_ingest, "STATE_DIR", root / "state"), patch.object(history_ingest, "REPORTS", root / "reports"), patch.object(history_ingest, "_credentials", return_value=(None, None)), patch.object(history_ingest, "discover_years", return_value=[2024]), patch.object(history_ingest, "_request", return_value={"results": [{"id":"https://openalex.org/W1", "title":"Test", "publication_year":2024}], "meta":{"next_cursor":"cursor-2"}}):
                summary = history_ingest.ingest_history(max_pages=1, per_page=1)
                state = json.loads((root / "state/openalex_2024.json").read_text())
                self.assertEqual(summary["pages_this_run"], 1)
                self.assertEqual(state["cursor"], "cursor-2")
                self.assertFalse(state["done"])
                self.assertEqual(state["records"], 1)

if __name__ == "__main__":
    unittest.main()
