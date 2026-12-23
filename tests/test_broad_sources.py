import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from gke import broad_sources

class BroadSourceTests(unittest.TestCase):
    def test_europeana_requires_key_without_network_or_secret_leak(self):
        with patch.object(broad_sources, "_load_secret", return_value=""):
            result = broad_sources.ingest_europeana()
        self.assertEqual(result["status"], "blocked_missing_api_key")
        self.assertEqual(result["records_added"], 0)
        self.assertNotIn("api_key", result)

    def test_chronicling_america_normalizes_newspaper_page_metadata(self):
        payload = {"results": [{"id": "https://www.loc.gov/resource/sn123/1/", "title": "The Daily Test",
            "date": "1901-03-04", "contributor": ["Editor"], "language": ["eng"],
            "description": ["A historic newspaper page"], "rights": ["No known restrictions"]}],
            "pagination": {"next": None, "total": 1}}
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            with patch.object(broad_sources, "STATE", root / "state"), patch.object(broad_sources, "REPORTS", root / "reports"), \
                 patch("gke.broad_sources._request_json", return_value=payload), patch("gke.broad_sources._write_partition", return_value=(1, root / "out.jsonl")) as writer, \
                 patch("gke.broad_sources.time.sleep"):
                result = broad_sources.ingest_chronicling_america(rows=1)
            row = writer.call_args.args[1][0]
        self.assertEqual(result["new_records"], 1)
        self.assertEqual(row["document_family"], "newspaper_page")
        self.assertEqual(row["date_metadata"]["date_basis"], "newspaper_issue_or_page_date")
        self.assertEqual(row["publication_year"], 1901)
        self.assertEqual(row["license_metadata"][0]["rights_statement"], "No known restrictions")

    def test_europeana_maps_provider_rights_and_date(self):
        payload = {"success": True, "items": [{"id": "/abc/123", "title": ["Manuscript"],
            "dcCreator": ["Scribe"], "year": ["1450"], "language": ["lat"],
            "dcDescription": ["A manuscript description"], "rights": ["http://rightsstatements.org/vocab/NoC/1.0/"],
            "dataProvider": ["Test Library"], "type": ["TEXT"]}], "nextCursor": None, "totalResults": 1}
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            with patch.object(broad_sources, "_load_secret", return_value="dummy-key"), \
                 patch.object(broad_sources, "STATE", root / "state"), patch.object(broad_sources, "REPORTS", root / "reports"), \
                 patch("gke.broad_sources._request_json", return_value=payload), patch("gke.broad_sources._write_partition", return_value=(1, root / "out.jsonl")) as writer, \
                 patch("gke.broad_sources.time.sleep"):
                result = broad_sources.ingest_europeana(theme="manuscript")
            row = writer.call_args.args[1][0]
        self.assertEqual(result["new_records"], 1)
        self.assertEqual(row["document_family"], "manuscript_or_archival_object")
        self.assertEqual(row["date_metadata"]["date_start_year"], 1450)
        self.assertEqual(row["catalogue_metadata"]["data_provider"], ["Test Library"])
        self.assertTrue(row["license_metadata"])

if __name__ == "__main__": unittest.main()
