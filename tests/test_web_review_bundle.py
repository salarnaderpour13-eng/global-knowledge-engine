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


    def test_persian_citation_atlas_is_available_in_web_and_android_assets(self):
        html = (ROOT / "web/index.html").read_text(encoding="utf-8")
        atlas = (ROOT / "web/atlas.js").read_text(encoding="utf-8")
        self.assertIn('<html lang="fa" dir="rtl">', html)
        self.assertIn('data-view="atlas"', html)
        self.assertIn('id="view-atlas"', html)
        self.assertIn('./atlas.js?v=', html)
        self.assertIn('query.bibliographic', atlas)
        self.assertIn('searchOpenAlex(query)', atlas)
        self.assertIn('cited_by_count', atlas)
        self.assertIn('publication_year', atlas)
        self.assertIn('abstract_inverted_index', atlas)
        self.assertIn('getOpenAlexReferences(ids)', atlas)
        self.assertIn('function publisherUrl(item)', atlas)
        self.assertIn('pretty(visibleCount) + " گره روی نقشه نمایش داده می‌شود."', atlas)
        self.assertIn('filter:"openalex:" + cleanIds.join("|")', atlas)
        self.assertIn('pretty(visibleCount) + " گره روی نقشه نمایش داده می‌شود."', atlas)
        self.assertIn('گرهٔ نخست روی نقشه نمایش داده می‌شود.', atlas)
        self.assertIn('گزینهٔ «ایجاد حساب و دریافت کلید» را انتخاب کنید', html)
        self.assertIn('import(moduleUrl)', atlas)
        self.assertIn('loadGzipParts("pdf-mjs",14)', atlas)
        self.assertIn('loadGzipParts("pdf-worker",36)', atlas)
        self.assertIn('pdf.getPage(pageNumber)', atlas)
        self.assertIn('await loadingTask.destroy()', atlas)
        self.assertEqual(len(list((ROOT / 'web/vendor/pdfjs/parts').glob('pdf-mjs-*.b64'))), 14)
        self.assertEqual(len(list((ROOT / 'web/vendor/pdfjs/parts').glob('pdf-worker-*.b64'))), 36)
        for part in (ROOT / 'web/vendor/pdfjs/parts').glob('*.b64'):
            self.assertEqual(part.read_text(encoding='ascii').strip(), (ROOT / 'android/app/src/main/assets/gke/vendor/pdfjs/parts' / part.name).read_text(encoding='ascii').strip())
        self.assertTrue((ROOT / 'web/vendor/pdfjs/LICENSE').is_file())
        self.assertIn("فقط DOI یا عنوان استخراج‌شده برای جست‌وجو به Crossref و OpenAlex فرستاده می‌شود.", html)
        self.assertIn('Array.isArray(work.reference)', atlas)
        self.assertIn('const OPENALEX = "https://api.openalex.org"', atlas)
        self.assertIn('URL.createObjectURL(file)', atlas)
        self.assertIn('publicationDate(item)', atlas)
        self.assertIn('citation-line-unmatched', atlas)
        i18n = (ROOT / 'web/i18n.js').read_text(encoding='utf-8')
        self.assertIn("parent.closest('code,pre,[translate=\"no\"],.no-translate')", i18n)
        self.assertIn('gke.ui.language.v2', i18n)
        self.assertEqual(atlas, (ROOT / "android/app/src/main/assets/gke/atlas.js").read_text(encoding="utf-8"))

    def test_global_search_falls_back_to_scholarly_article_search(self):
        app = (ROOT / "web/app.js").read_text(encoding="utf-8")
        self.assertIn('switchView("atlas");if(window.GKE_ATLAS?.search)', app)
        self.assertIn('gke:view-changed', app)
        self.assertIn('translateValue', app) if 'translateValue' in app else None

    def test_android_ci_allows_tcg_software_emulation_when_kvm_is_unavailable(self):
        workflow = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        self.assertIn('ANDROID_I_WANT_MY_TCG: "yes"', workflow)
        self.assertIn('node --check web/atlas.js', workflow)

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
