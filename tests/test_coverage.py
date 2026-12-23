import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from gke import coverage


class CoverageTests(unittest.TestCase):
    def test_date_basis_matrices_are_separate_and_count_distinct_records(self):
        sample = [{
            "canonical_id": "work:ancient", "sources": ["PapyriInfoAPIS"],
            "document_family": "manuscript", "publication_year": 1890,
            "date_metadata": [
                {"date_basis": "composition", "date_start_year": -300, "date_end_year": -300},
                {"date_basis": "manuscript_witness", "date_start_year": 250, "date_end_year": 250},
                {"date_basis": "composition", "date_start_year": -300, "date_end_year": -200},
            ]
        }]
        with tempfile.TemporaryDirectory() as td:
            root = Path(td); corpus = root / "data/processed/unified_corpus.jsonl"
            corpus.parent.mkdir(parents=True); corpus.write_text("".join(json.dumps(x)+"\n" for x in sample), encoding="utf8")
            with patch.object(coverage, "CORPUS", corpus), patch.object(coverage, "REPORTS", root / "reports"):
                result = coverage.audit_coverage(start_year=-600, end_year=2026)
            hw = result["historical_window"]
            self.assertEqual(hw["annual_matrices_by_date_basis"]["composition"][300]["distinct_canonical_records"], 1)
            self.assertEqual(hw["annual_matrices_by_date_basis"]["manuscript_witness"][849]["distinct_canonical_records"], 1)
            self.assertEqual(hw["annual_matrices_by_date_basis"]["publication_or_source_publication_year"][2489]["distinct_canonical_records"], 1)
            self.assertEqual(hw["interval_records_not_assigned_to_single_year"]["composition"], 1)

    def test_registry_documents_limits_and_audit_is_descriptive(self):
        sample = [
            {"sources": ["OpenAlex"], "document_family": "article_or_serial_content", "publication_year": 2020, "doi": "10.x/a", "abstract": "abstract", "languages": ["en"], "authors": ["A"], "date_metadata": []},
            {"sources": ["OpenLibrary"], "document_family": "book_or_book_component", "publication_year": 1900, "doi": "", "abstract": "", "languages": ["fa"], "authors": [], "date_metadata": []},
        ]
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            corpus = root / "data/processed/unified_corpus.jsonl"
            corpus.parent.mkdir(parents=True)
            corpus.write_text("".join(json.dumps(x)+"\n" for x in sample), encoding="utf8")
            with patch.object(coverage, "CORPUS", corpus), patch.object(coverage, "REPORTS", root / "reports"):
                result = coverage.audit_coverage()
            self.assertEqual(result["canonical_records"], 2)
            self.assertIn("OpenAlex", result["sources"])
            self.assertIn("complete", result["interpretation_warning"])
            self.assertEqual(result["historical_window"]["annual_slots"], 2626)
            self.assertEqual(result["historical_window"]["minimum_total_target"], 52520)
            self.assertEqual(result["historical_window"]["stretch_total_target"], 131300)
            self.assertTrue((root / "reports/source_coverage_audit.json").exists())


if __name__ == "__main__":
    unittest.main()
