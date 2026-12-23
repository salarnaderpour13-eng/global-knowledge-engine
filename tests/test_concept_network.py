import unittest
from gke.concept_network import build_concept_network

class ConceptNetworkTests(unittest.TestCase):
    def test_invalid_limits(self):
        with self.assertRaises(ValueError): build_concept_network(0)
        with self.assertRaises(ValueError): build_concept_network(10,0)

if __name__ == '__main__': unittest.main()
