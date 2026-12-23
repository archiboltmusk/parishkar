import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_accountability as rac


class TestRadarAccountability(unittest.TestCase):
    def test_evidence_tier_and_score_gating(self):
        self.assertEqual(rac.classify_evidence_tier({"source_url": "wbtenders.gov.in/12"}), "tier_1_official")
        self.assertEqual(rac.classify_evidence_tier({"photo_scrubbed": True}), "tier_2_field")
        self.assertEqual(rac.classify_evidence_tier({"source_url": "news.example.org/story"}), "tier_3_press")
        self.assertEqual(rac.classify_evidence_tier({"note": "rumor"}), "tier_4_unverified")
        self.assertFalse(rac.can_enter_public_score({"note": "rumor"}))
        self.assertTrue(rac.can_enter_public_score({"source_url": "wbtenders.gov.in/12"}))

    def test_ground_quorum_requires_two_independent_reporters(self):
        q = rac.evaluate_ground_quorum([
            {"tender_id": "T-1", "reporter_hash": "r1", "status": "Incomplete"},
            {"tender_id": "T-1", "reporter_hash": "r2", "status": "Incomplete"},
            {"tender_id": "T-2", "reporter_hash": "r1", "status": "No site board"},
            {"tender_id": "T-2", "reporter_hash": "r1", "status": "No site board"},
        ])
        self.assertTrue(q["T-1"]["quorum_verified"])
        self.assertFalse(q["T-2"]["quorum_verified"])

    def test_coercion_records_drop_accusatory_or_unreferenced_tips(self):
        cleaned = rac.normalize_coercion_records([
            {
                "official_ref": "FIR-2026-44",
                "summary": "Complaint filed regarding alleged threat to RTI applicant following tender query.",
                "source_url": "ecourts.gov.in/case/44",
            },
            {
                "official_ref": "UNVER-1",
                "summary": "He is a corrupt criminal goonda.",
                "source_url": "ecourts.gov.in/case/45",
            },
            {
                "summary": "Missing official reference number.",
                "source_url": "ecourts.gov.in/case/46",
            },
        ])
        self.assertEqual(len(cleaned), 1)
        self.assertEqual(cleaned[0]["official_ref"], "FIR-2026-44")

    def test_right_of_reply_preserved(self):
        replies = rac.normalize_right_of_reply([
            {
                "target_id": "T-1",
                "respondent": "Executive Engineer Office",
                "reply_type": "official_clarification",
                "date": "2026-09-02",
                "statement": "Work order timeline extended due to monsoon clearance order.",
                "document_url": "wbtenders.gov.in/order/1",
            }
        ])
        self.assertEqual(len(replies), 1)
        self.assertEqual(replies[0]["target_id"], "T-1")
        self.assertEqual(replies[0]["evidence_tier"], "tier_1_official")


if __name__ == "__main__":
    unittest.main()
