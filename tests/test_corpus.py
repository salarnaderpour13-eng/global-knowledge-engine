import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from gke import corpus

class CorpusTests(unittest.TestCase):
    def test_newspaper_family_and_source_native_type_are_preserved(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); raw=root/'raw'; (raw/'catalogues').mkdir(parents=True)
            row={"source":"ChroniclingAmerica","source_record_id":"page:1","source_ids":{"chroniclingamerica":"page:1"},
                 "title":"Historic Gazette","type":"historical_newspaper_page","document_family":"newspaper_page",
                 "source_native_document_type":"newspaper_page","publication_year":1901,"date_metadata":{},"record_level":"newspaper_page_record"}
            (raw/'catalogues'/'chronicling_america_records.jsonl').write_text(json.dumps(row)+'\n')
            out=root/'processed'/'unified.jsonl'; reports=root/'reports'
            with patch.object(corpus,'ROOT',root), patch.object(corpus,'RAW',raw), patch.object(corpus,'OUT',out), patch.object(corpus,'REPORTS',reports):
                corpus.build_unified_corpus(); merged=json.loads(out.read_text().strip())
            self.assertEqual(merged['document_family'],'newspaper_page')
            self.assertEqual(merged['source_native_document_type'],'newspaper_page')

    def test_doi_merge_preserves_provenance(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); raw=root/'raw'; raw.mkdir(); (raw/'history_partitions').mkdir(); (raw/'crossref_partitions').mkdir()
            (raw/'history_partitions'/'works_1900.jsonl').write_text(json.dumps({"work_id":"W1","doi":"https://doi.org/10.X/ABC","title":"A","publication_year":1900,"topics":["Physics"],"keywords":[],"abstract":"short","source":"OpenAlex"})+'\n')
            (raw/'crossref_partitions'/'works_1900.jsonl').write_text(json.dumps({"work_id":"https://doi.org/10.x/abc","doi":"10.x/abc","title":"A longer title","publication_year":1900,"topics":[],"keywords":["physics"],"abstract":"a longer abstract","source":"Crossref"})+'\n')
            out=root/'processed'/'unified.jsonl'; reports=root/'reports'
            with patch.object(corpus,'ROOT',root), patch.object(corpus,'RAW',raw), patch.object(corpus,'OUT',out), patch.object(corpus,'REPORTS',reports):
                result=corpus.build_unified_corpus()
                row=json.loads(out.read_text().strip())
            self.assertEqual(result['source_rows'],2); self.assertEqual(result['canonical_works'],1)
            self.assertEqual(set(row['sources']),{'OpenAlex','Crossref'})
            self.assertEqual(row['title'],'A longer title')

if __name__=='__main__': unittest.main()
