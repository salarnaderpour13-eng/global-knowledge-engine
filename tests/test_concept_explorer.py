import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from gke.concept_explorer import build_concept_profile

class ConceptExplorerTests(unittest.TestCase):
    def test_configurable_top_k_and_topology(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'corpus.jsonl'
            p.write_text('{"canonical_id":"x1","title":"General relativity and cosmology","abstract":"Tests confirm general relativity in observations.","topics":["physics","cosmology"],"keywords":["gravity"],"publication_year":2020,"type":"article"}\n{"canonical_id":"x2","title":"General relativity in popular culture","abstract":"A discussion of general relativity.","topics":["culture"],"keywords":["gravity","media"],"publication_year":2021}\n',encoding='utf8')
            with patch('gke.concept_explorer.CORPUS',p), patch('gke.concept_explorer.REPORTS',Path(td)/'reports'), patch('gke.concept_explorer.OUT',Path(td)/'out'):
                result=build_concept_profile('general relativity',top_k=2)
            self.assertEqual(result['profile']['corpus_records_matching'],2)
            self.assertEqual(len(result['graph']['nodes']),3)
            self.assertEqual(len(result['profile']['top_keywords']),2)

    def test_top_k_range(self):
        with self.assertRaises(ValueError): build_concept_profile('x',top_k=0)

if __name__=='__main__': unittest.main()
