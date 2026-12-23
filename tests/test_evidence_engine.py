import tempfile, unittest
from pathlib import Path
from gke.evidence_engine import split_sentences, classify_type

class EvidenceQueueTests(unittest.TestCase):
    def test_sentence_offsets_preserve_exact_text(self):
        source='Intro. The measured variable was associated with the outcome across the observed sample.'
        hits=list(split_sentences(source))
        self.assertEqual(source[hits[0][1]:hits[0][2]], hits[0][0])
    def test_causal_and_association_are_distinguished_as_candidates(self):
        self.assertEqual(classify_type('Exposure was associated with the outcome.'), 'association_candidate')
        self.assertEqual(classify_type('Exposure causes the measured outcome.'), 'causal_candidate')
    def test_ambiguous_sentence_not_forced_to_support(self):
        self.assertEqual(classify_type('The results demonstrate a complex pattern.'), 'descriptive_or_unknown')

if __name__=='__main__': unittest.main()
