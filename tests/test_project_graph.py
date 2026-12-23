import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from gke.project_graph import (
    build_project_graph,
    build_project_timeline,
    load_project_records,
    normalize_concept,
    write_project_graph,
)


class ProjectGraphTests(unittest.TestCase):
    def test_unicode_normalization_and_persian_alias(self):
        self.assertEqual(normalize_concept("  General   Relativity "), "general relativity")
        self.assertEqual(normalize_concept("نسبیتِ عام"), "نسبیت عام")
        records = [
            {"id": "r1", "title": "Relativity", "year": 1915, "keywords": ["نسبیت عام", "gravity"], "source": "A"},
            {"id": "r2", "title": "General relativity", "year": 1916, "keywords": ["general relativity", "gravity"], "source": "B"},
        ]
        graph = build_project_graph(records, min_candidate_frequency=2, snapshot_path="")
        by_key = {node["concept_key"]: node for node in graph["nodes"]}
        node = by_key["general relativity"]
        self.assertEqual(node["project_document_frequency"], 2)
        self.assertEqual(node["evidence_class"], "source_provided_keyword")
        self.assertEqual(set(node["supporting_record_ids"]), {"r1", "r2"})

    def test_edges_are_record_level_and_keep_provenance(self):
        records = [
            {"id": "r1", "title": "A long title", "keywords": ["quantum mechanics", "gravity"]},
            {"id": "r2", "title": "Another title", "keywords": ["quantum mechanics", "gravity"]},
            {"id": "r3", "title": "Third title", "keywords": ["quantum mechanics"]},
        ]
        graph = build_project_graph(records, min_candidate_frequency=2, snapshot_path="")
        edge = next(e for e in graph["edges"] if e["relation"] == "document_level_cooccurrence")
        self.assertEqual(edge["project_document_frequency"], 2)
        self.assertEqual(set(edge["supporting_record_ids"]), {"r1", "r2"})
        self.assertIn("source_keyword", edge["provenance_classes"])
        self.assertIn("Co-occurrence only", edge["claim_boundary"])

    def test_text_candidates_are_thresholded_and_not_promoted_to_verified_concepts(self):
        records = [
            {"id": "r1", "title": "Complex systems dynamics", "abstract": "Complex systems dynamics are studied", "keywords": []},
            {"id": "r2", "title": "Complex systems dynamics", "abstract": "Complex systems dynamics appear in networks", "keywords": []},
            {"id": "r3", "title": "Unrelated single occurrence", "abstract": "A unique phrase here", "keywords": []},
        ]
        graph = build_project_graph(records, min_candidate_frequency=2, snapshot_path="")
        nodes = {n["concept_key"]: n for n in graph["nodes"]}
        self.assertIn("complex systems", nodes)
        self.assertEqual(nodes["complex systems"]["evidence_class"], "text_derived_candidate")
        self.assertFalse(any("unique phrase" in key for key in nodes))

    def test_exact_snapshot_match_keeps_population_counts_separate(self):
        snapshot = {
            "nodes": [
                {"id": "g1", "label": "general relativity", "document_frequency": 100, "source_coverage_count": 3},
                {"id": "g2", "label": "gravity", "document_frequency": 80, "source_coverage_count": 2},
            ],
            "edges": [
                {"id": "e1", "source": "g1", "target": "g2", "document_frequency": 40, "normalized_jaccard": 0.3}
            ],
        }
        records = [{"id": "p1", "title": "General relativity", "keywords": ["general relativity", "gravity"]}]
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "snapshot.json"
            path.write_text(json.dumps(snapshot), encoding="utf-8")
            graph = build_project_graph(records, min_candidate_frequency=1, snapshot_path=path)
        by_id = {n["id"]: n for n in graph["nodes"]}
        self.assertEqual(by_id["g1"]["project_document_frequency"], 1)
        self.assertEqual(by_id["g1"]["global_document_frequency"], 100)
        project_edge = next(e for e in graph["edges"] if e["relation"] == "document_level_cooccurrence")
        global_edge = next(e for e in graph["edges"] if e["relation"] == "snapshot_document_level_cooccurrence")
        self.assertEqual(project_edge["project_document_frequency"], 1)
        self.assertEqual(global_edge["global_document_frequency"], 40)
        self.assertEqual(global_edge["project_document_frequency"], 0)

    def test_default_snapshot_falls_back_to_public_dashboard_bundle(self):
        public_bundle = {
            "network": {
                "nodes": [
                    {"id": "global-1", "label": "general relativity", "document_frequency": 100, "source_coverage_count": 4}
                ],
                "edges": [],
            }
        }
        records = [
            {"id": "p1", "title": "Relativity overview", "keywords": ["general relativity"]}
        ]
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            dashboard = root / "web" / "data" / "gke-dashboard.json"
            dashboard.parent.mkdir(parents=True)
            dashboard.write_text(json.dumps(public_bundle), encoding="utf-8")
            with patch("gke.project_graph.ROOT", root), patch(
                "gke.project_graph.DEFAULT_SNAPSHOT", root / "reports" / "global_concept_network.json"
            ):
                graph = build_project_graph(records, min_candidate_frequency=1)
        self.assertEqual(graph["nodes"][0]["global_snapshot_node_id"], "global-1")
        self.assertEqual(graph["nodes"][0]["global_document_frequency"], 100)
        self.assertEqual(graph["nodes"][0]["project_document_frequency"], 1)

    def test_explicit_missing_snapshot_disables_default_snapshot_fallback(self):
        records = [{"id": "p1", "title": "Relativity overview", "keywords": ["general relativity"]}]
        with tempfile.TemporaryDirectory() as tmp:
            with patch("gke.project_graph.ROOT", Path(tmp)):
                graph = build_project_graph(
                    records, min_candidate_frequency=1, snapshot_path=Path(tmp) / "missing.json"
                )
        self.assertIsNone(graph["nodes"][0]["global_snapshot_node_id"])
        self.assertEqual(graph["summary"]["matched_global_snapshot_concepts"], 0)

    def test_native_project_file_parser_round_trips_escaped_fields(self):
        content = (
            "GKE_PROJECT\t1\n"
            "TITLE\tproject\n"
            "RECORD_COUNT\t1\n"
            "RECORD\tr1\tA title\tA. Author\t2020\t10.1234/test\thttps://example.org\tLine one\\nLine two\tarticle\tcomplex systems; networks\ten\tmanual-entry\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sample.gkeproj"
            path.write_text(content, encoding="utf-8")
            records = load_project_records(path)
        self.assertEqual(records[0]["abstract"], "Line one\nLine two")
        self.assertEqual(records[0]["keywords"], "complex systems; networks")
        self.assertEqual(records[0]["year"], "2020")

    def test_timeline_uses_only_explicit_valid_publication_year(self):
        records = [
            {"id": "r1", "title": "A", "year": 2020, "source": "A"},
            {"id": "r2", "title": "B", "year": "2021", "source": "B"},
            {"id": "r3", "title": "C", "year": "undated", "source": "C"},
            {"id": "r4", "title": "D", "year": 10000, "source": "D"},
        ]
        graph = build_project_graph(records, snapshot_path="")
        timeline = build_project_timeline(graph, records)
        self.assertEqual([x["year"] for x in timeline["years"]], [2020, 2021])
        self.assertIn("not automatically an origin date", timeline["warning"])

    def test_duplicate_source_record_ids_receive_unique_internal_ids(self):
        records = [
            {"id": "same-id", "title": "First paper", "keywords": ["gravity"]},
            {"id": "same-id", "title": "Second paper", "keywords": ["gravity"]},
        ]
        graph = build_project_graph(records, min_candidate_frequency=1, snapshot_path="")
        gravity = next(node for node in graph["nodes"] if node["concept_key"] == "gravity")
        self.assertEqual(gravity["project_document_frequency"], 2)
        self.assertEqual(gravity["supporting_record_ids"], ["same-id", "same-id#duplicate-2"])
        self.assertEqual(gravity["sample_records"][1]["source_record_id"], "same-id")

    def test_explicit_keyword_extraction_is_bounded_per_record(self):
        keywords = [f"concept term {index}" for index in range(100)]
        graph = build_project_graph(
            [{"id": "many-keywords", "title": "A title", "keywords": keywords}],
            min_candidate_frequency=1,
            snapshot_path="",
        )
        self.assertEqual(graph["summary"]["max_source_keywords_per_record"], 32)
        self.assertEqual(graph["summary"]["max_text_candidate_phrases_per_record"], 32)
        self.assertLessEqual(len(graph["nodes"]), 32)

    def test_write_outputs_and_limits(self):
        records = [{"id": "r1", "title": "Example", "keywords": ["one concept", "another concept"]}]
        graph = build_project_graph(records, min_candidate_frequency=1, snapshot_path="")
        timeline = build_project_timeline(graph, records)
        with tempfile.TemporaryDirectory() as tmp:
            files = write_project_graph(graph, tmp, timeline)
            self.assertTrue(Path(files["graph_json"]).exists())
            self.assertTrue(Path(files["nodes_csv"]).exists())
            self.assertTrue(Path(files["edges_csv"]).exists())
            self.assertTrue(Path(files["timeline_json"]).exists())
            self.assertTrue(Path(files["graphml"]).exists())
        with self.assertRaises(ValueError):
            build_project_graph(records, min_candidate_frequency=0)


if __name__ == "__main__":
    unittest.main()
