import unittest
from gke.discipline_reception import norm, validate_impact_record, score_impact_record

class DisciplineReceptionTests(unittest.TestCase):
    def test_persian_normalization(self):
        self.assertEqual(norm('علم كاربردي'), 'علم کاربردی')

    def test_acceptance_and_rejection_both_keep_impact_magnitude(self):
        base={"subject_id":"work:1","community_or_institution":"National curriculum board","region":"Example region","period":"1980-2000","indicator_type":"teaching_curriculum","evidence_url":"https://example.org/evidence","evidence_summary":"Documented curriculum adoption","disciplinary_impact":4,"popular_culture_impact":3,"reach":4,"intensity":3,"duration":4}
        accepted={**base,"impact_direction":"acceptance"}
        rejected={**base,"impact_direction":"rejection","evidence_summary":"Documented sustained public opposition"}
        self.assertTrue(validate_impact_record(accepted))
        self.assertEqual(score_impact_record(accepted)["disciplinary_impact_score"],80)
        self.assertEqual(score_impact_record(rejected)["popular_culture_impact_score"],60)
        self.assertEqual(score_impact_record(rejected)["impact_direction"],"rejection")

    def test_rejects_unsupported_score_without_evidence(self):
        with self.assertRaises(ValueError): score_impact_record({"impact_direction":"acceptance"})

if __name__=='__main__': unittest.main()
