import unittest
from gke.access_audit import classify_access

class AccessAuditTests(unittest.TestCase):
    def test_unknown_rights_are_not_assumed_open(self):
        result = classify_access({"landing_page_url": "https://example.org/item"})
        self.assertEqual(result["access_status"], "link_available_rights_unknown")
        self.assertFalse(result["full_text_verified"])

    def test_open_license_is_candidate_not_verified_text(self):
        result = classify_access({"license_metadata": [{"rights_statement": "CC BY 4.0"}]})
        self.assertEqual(result["access_status"], "open_license_or_public_domain_candidate")
        self.assertFalse(result["full_text_verified"])

    def test_restricted_rights_take_precedence(self):
        result = classify_access({"landing_page_url": "https://example.org", "license_metadata": [{"rights_statement": "All rights reserved"}]})
        self.assertEqual(result["access_status"], "rights_restricted_or_closed")

    def test_abstract_only_is_not_full_text(self):
        result = classify_access({"abstract": "A short abstract"})
        self.assertEqual(result["access_status"], "metadata_or_abstract_only")

if __name__ == '__main__':
    unittest.main()
