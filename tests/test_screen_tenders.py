import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import screen_tenders  # noqa: E402


class TestScreenTenders(unittest.TestCase):
    def test_flags_splitting_and_cover_bid_spacing(self):
        batch = [
            {
                "id": "T-1",
                "department": "Municipal Engg",
                "published_date": "2026-11-01",
                "ecv_lakh": 4.90,
                "window_days": 5,
                "disqualified_count": 3,
                "bids_lakh": [4.88, 4.98, 5.08],
                "bidders": ["Firm A", "Firm B", "Firm C"],
                "winner": "Firm A",
            },
            {
                "id": "T-2",
                "department": "Municipal Engg",
                "published_date": "2026-11-12",
                "ecv_lakh": 4.85,
                "window_days": 6,
                "disqualified_count": 2,
                "bids_lakh": [4.82, 4.92, 5.02],
                "bidders": ["Firm B", "Firm A", "Firm C"],
                "winner": "Firm B",
            },
        ]
        res = screen_tenders.screen_batch(batch)
        self.assertEqual(len(res["split_clusters"]), 1)
        self.assertEqual(res["high_risk_count"], 2)
        top = res["ranked_tenders"][0]
        self.assertGreaterEqual(top["triage_score"], 75)
        self.assertIn("uniform_cover_bid_spacing", top["flags"])
        self.assertIn("tender_splitting_cluster", top["flags"])

    def test_clean_competitive_tender_scores_zero(self):
        clean = {
            "id": "T-CLEAN",
            "department": "PHE",
            "published_date": "2026-12-01",
            "ecv_lakh": 15.0,
            "window_days": 21,
            "disqualified_count": 0,
            "bids_lakh": [12.4, 13.6, 14.5, 15.2],
            "bidders": ["Alpha", "Beta", "Gamma", "Delta"],
            "winner": "Alpha",
        }
        res = screen_tenders.score_tender(clean)
        self.assertEqual(res["triage_score"], 0)
        self.assertEqual(res["flags"], [])

    def test_rotation_summary_counts_co_bids(self):
        batch = [
            {"id": "1", "bidders": ["A", "B"], "winner": "A"},
            {"id": "2", "bidders": ["A", "B"], "winner": "B"},
        ]
        rot = screen_tenders.compute_rotation_summary(batch)
        self.assertEqual(len(rot), 2)
        self.assertEqual(rot[0]["win_share_pct"], 50.0)
        self.assertEqual(rot[0]["top_co_bidders"][0]["co_bids"], 2)


if __name__ == "__main__":
    unittest.main()
