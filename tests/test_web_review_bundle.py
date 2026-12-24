import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class WebReviewBundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = json.loads((ROOT / "web/data/claim_review_queue.json").read_text(encoding="utf-8"))
        cls.items = cls.payload["items"]

    def test_queue_has_expected_schema_and_all_287_rows(self):
        self.assertEqual(self.payload["schema"], "gke-claim-review-queue")
        self.assertEqual(self.payload["count"], 287)
        self.assertEqual(len(self.items), 287)

    def test_claim_ids_are_unique_and_source_metadata_is_linked(self):
        ids = [row["claim_id"] for row in self.items]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(all(row.get("source", {}).get("landing_page_url", "").startswith(("https://", "http://")) for row in self.items))

    def test_queue_does_not_prejudge_evidence(self):
        self.assertTrue(all(row.get("polarity") == "unknown" for row in self.items))
        self.assertTrue(all(row.get("validated_claim") == "False" for row in self.items))
        self.assertTrue(all(row.get("evidence", {}).get("result_relation") in (None, "unassessed") for row in self.items))

    def test_page_loads_embedded_queue_before_app_boot(self):
        html = (ROOT / "web/index.html").read_text(encoding="utf-8")
        self.assertIn("./data/claim_review_queue.js", html)
        self.assertLess(html.index("claim_review_queue.js"), html.index("app.js?v="))


    def test_language_index_covers_requested_languages(self):
        manifest_text = (ROOT / "web/data/language-index-manifest.js").read_text(encoding="utf-8")
        manifest = json.loads(manifest_text.split("=", 1)[1].rstrip(";\n"))
        for code, expected in (("fa", 1), ("grc", 2617), ("la", 1074), ("zh", 443), ("ara", 36), ("fre", 9), ("ger", 8), ("lat", 8), ("chi", 4), ("arabic", 3)):
            self.assertEqual(manifest[code], expected)
            self.assertTrue((ROOT / "web/data/language-index-part-0.js").is_file())

    def test_language_index_is_lazy_loaded_before_no_app_boot_dependency(self):
        html = (ROOT / "web/index.html").read_text(encoding="utf-8")
        self.assertIn("./data/language-index-manifest.js", html)
        self.assertLess(html.index("language-index-manifest.js"), html.index("app.js?v="))
        app = (ROOT / "web/app.js").read_text(encoding="utf-8")
        self.assertIn("language-index-part-${index}.js", app)
        self.assertIn("DecompressionStream", app)

    def test_all_language_indexes_are_mirrored_to_android(self):
        for index in range(4):
            bundle = ROOT / f"web/data/language-index-part-{index}.js"
            self.assertTrue(bundle.is_file())
            self.assertEqual(bundle.read_bytes(), (ROOT / f"android/app/src/main/assets/gke/data/language-index-part-{index}.js").read_bytes())


    def test_persian_language_code_displays_data_quality_warning(self):
        app = (ROOT / "web/app.js").read_text(encoding="utf-8")
        self.assertIn('if(code==="fa")', app)
        self.assertIn("راستی‌آزمایی کنید", app)

    def test_android_webview_dom_storage_is_enabled_for_local_reviews(self):
        activity = (ROOT / "android/app/src/main/java/org/gke/mobile/MainActivity.kt").read_text(encoding="utf-8")
        self.assertIn("settings.domStorageEnabled = true", activity)
        self.assertIn("fun gunzipBase64", activity)

    def test_ci_builds_and_installs_debug_apk_in_android_emulator(self):
        workflow = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        for expected in ("android-emulator-smoke:", "reactivecircus/android-emulator-runner@v2", "api-level: 35", "gradle --no-daemon --stacktrace :app:assembleDebug", "adb install -r", "adb shell am start", "upload-artifact@v4"):
            self.assertIn(expected, workflow)

    def test_qa_report_marks_physical_device_test_as_pending(self):
        report = (ROOT / "docs/QA_REMEDIATION_2026-12-24.md").read_text(encoding="utf-8")
        self.assertIn("physical Android device", report)
        self.assertIn("physical-device test remains", report)


    def test_compressed_language_bundle_round_trips(self):
        import base64, gzip, re
        encoded_parts=[]
        for index in range(4):
            source = (ROOT / f"web/data/language-index-part-{index}.js").read_text(encoding="utf-8")
            match = re.search(r'\['+str(index)+r'\]="([A-Za-z0-9+/=]+)"', source)
            self.assertIsNotNone(match)
            encoded_parts.append(match.group(1))
        records = json.loads(gzip.decompress(base64.b64decode("".join(encoded_parts))))
        self.assertEqual(len(records), 40)
        self.assertEqual(len(records["grc"]), 2617)
        self.assertEqual(len(records["en"]), 62283)

    def test_android_receives_review_queue_and_favicon(self):
        for relative in ("data/claim_review_queue.json", "data/claim_review_queue.js", "favicon.svg"):
            self.assertEqual((ROOT / "web" / relative).read_bytes(), (ROOT / "android/app/src/main/assets/gke" / relative).read_bytes())

if __name__ == "__main__":
    unittest.main()
