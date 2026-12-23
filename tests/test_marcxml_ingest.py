import tempfile, unittest, json
from pathlib import Path
from gke import historical_catalogues as hc
from gke.historical_catalogues import _marc_record_to_row
import xml.etree.ElementTree as ET

NS='http://www.loc.gov/MARC21/slim'

class MarcXmlTests(unittest.TestCase):
    def test_bibliographic_fields_and_bce_date_are_preserved(self):
        xml=f'''<record xmlns="{NS}"><leader>00000nam a2200000 i 4500</leader>
        <controlfield tag="001">123456</controlfield><controlfield tag="010">2003547575</controlfield>
        <datafield tag="245"><subfield code="a">A treatise on astronomy</subfield></datafield>
        <datafield tag="100"><subfield code="a">Ancient Author</subfield></datafield>
        <datafield tag="046"><subfield code="k">-0044</subfield><subfield code="l">-0040</subfield></datafield>
        <datafield tag="650"><subfield code="a">Astronomy</subfield></datafield>
        <datafield tag="020"><subfield code="a">9780000000000</subfield></datafield>
        <datafield tag="775"><subfield code="t">Later edition</subfield></datafield></record>'''
        rec=ET.fromstring(xml)
        row=_marc_record_to_row(rec,'fixture.xml',1)
        self.assertEqual(row['source_record_id'],'123456')
        self.assertEqual(row['title'],'A treatise on astronomy')
        self.assertEqual((row['date_metadata']['date_start_year'],row['date_metadata']['date_end_year']),(-44,-40))
        self.assertEqual(row['publication_year'],None)
        self.assertEqual(row['authors'],['Ancient Author'])
        self.assertEqual(row['catalogue_metadata']['related_records'][0]['tag'],'775')

    def test_streaming_import_is_restart_safe(self):
        xml=f'''<collection xmlns="{NS}"><record><leader>00000nam a2200000 i 4500</leader><controlfield tag="001">repeat-id</controlfield><datafield tag="245"><subfield code="a">Test work</subfield></datafield><datafield tag="046"><subfield code="k">-0300</subfield></datafield></record></collection>'''
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); src=root/'sample.xml'; src.write_text(xml,encoding='utf-8')
            old=(hc.RAW,hc.STATE,hc.REPORTS)
            hc.RAW=root/'raw'; hc.STATE=root/'state'; hc.REPORTS=root/'reports'
            try:
                first=hc.ingest_loc_marcxml(src)
                second=hc.ingest_loc_marcxml(src)
                self.assertEqual(first['new_records_written'],1)
                self.assertEqual(second['new_records_written'],0)
                rows=[json.loads(x) for x in (root/'raw'/'loc_marc_records.jsonl').read_text().splitlines()]
                self.assertEqual(len(rows),1)
                self.assertEqual(rows[0]['date_metadata']['date_start_year'],-300)
            finally:
                hc.RAW,hc.STATE,hc.REPORTS=old

    def test_openlibrary_dump_imports_work_and_edition_records(self):
        import gzip
        rows=[
            '/type/work\t/works/OL1W\t1\t2020-01-01T00:00:00.000000\t'+json.dumps({'title':'Ancient astronomy','first_publish_date':'300 BCE','authors':[{'author':{'key':'/authors/OL1A'}}],'subjects':['astronomy']}) ,
            '/type/edition\t/books/OL2M\t1\t2020-01-01T00:00:00.000000\t'+json.dumps({'title':'Ancient astronomy edition','publish_date':'1890','works':[{'key':'/works/OL1W'}],'isbn_13':['9780000000000']})]
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); src=root/'ol_dump.txt.gz'
            with gzip.open(src,'wt',encoding='utf-8') as f: f.write('\n'.join(rows)+'\n')
            old=(hc.RAW,hc.STATE,hc.REPORTS); hc.RAW=root/'raw'; hc.STATE=root/'state'; hc.REPORTS=root/'reports'
            try:
                first=hc.ingest_openlibrary_dump(src); second=hc.ingest_openlibrary_dump(src)
                self.assertEqual(first['new_records_written'],2); self.assertEqual(second['new_records_written'],0)
                data=[json.loads(x) for x in (root/'raw'/'openlibrary_dump_records.jsonl').read_text().splitlines()]
                work=next(x for x in data if x['record_level']=='work_record')
                edition=next(x for x in data if x['record_level']=='edition_record')
                self.assertEqual(work['date_metadata']['date_start_year'],-300)
                self.assertEqual(edition['catalogue_metadata']['edition_of'],['/works/OL1W'])
            finally: hc.RAW,hc.STATE,hc.REPORTS=old

if __name__=='__main__': unittest.main()
