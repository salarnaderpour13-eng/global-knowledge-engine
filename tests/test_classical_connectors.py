import unittest
from gke.historical_catalogues import _AtlasHTMLParser, _parse_dclp_xml, parse_historical_date

class ClassicalConnectorTests(unittest.TestCase):
    def test_atlas_extracts_heading_and_cts_links(self):
        p = _AtlasHTMLParser('<h1>Thucydides</h1><a href="/library/urn:cts:greekLit:tlg0003.tlg001/">History</a>')
        self.assertEqual(p.heading, 'Thucydides')
        self.assertEqual(p.links[0][0], '/library/urn:cts:greekLit:tlg0003.tlg001/')

    def test_dclp_xml_extracts_title_and_origdate(self):
        xml = '''<TEI xmlns="http://www.tei-c.org/ns/1.0"><teiHeader><fileDesc><titleStmt><title>Test Papyrus</title></titleStmt></fileDesc><profileDesc><creation><origDate>2nd century BCE</origDate></creation></profileDesc></teiHeader><text><body><div><ab>Sample transcription</ab></div></body></text></TEI>'''
        title, date_expr, langs, has_text, meta = _parse_dclp_xml(xml, 'test.xml')
        self.assertEqual(title, 'Test Papyrus')
        self.assertEqual(date_expr, '2nd century BCE')
        self.assertTrue(has_text)
        self.assertEqual(parse_historical_date(date_expr)['date_start_year'], -200)

    def test_unknown_dates_stay_unknown(self):
        d = parse_historical_date('')
        self.assertIsNone(d['date_start_year'])
        self.assertEqual(d['date_precision'], 'unknown')

if __name__ == '__main__': unittest.main()
