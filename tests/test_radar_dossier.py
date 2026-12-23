import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_anomaly as ra
import radar_dossier as rd
import radar_ingest as ri


class TestRadarDossier(unittest.TestCase):
    def test_dossier_builds_rti_and_passes_layer4_safety_lint(self):
        feed = ri.build_unified_feed(
            tenders=[
                {
                    "id": "2026_PRL_77",
                    "title": "Bituminous Road Strengthening Ward 12",
                    "department": "Purulia Municipality",
                    "district": "Purulia",
                    "ward": "Ward 12",
                    "ecv_lakh": 4.92,
                    "final_lakh": 6.25,
                    "published_date": "2026-08-01",
                    "closing_date": "2026-08-05",
                    "bids_lakh": [4.90, 5.10, 5.30],
                    "bidders": ["Alpha Constructions Pvt Ltd", "Beta Traders", "Gamma Works"],
                    "winner": "Alpha Constructions Pvt Ltd",
                    "disqualified_count": 3,
                    "source_url": "wbtenders.gov.in/sample/77",
                }
            ],
            entities=[
                {"name": "Alpha Constructions Pvt Ltd", "directors": ["R. Sen"]},
                {"name": "Beta Traders", "directors": ["R. Sen"]},
            ],
        )
        report = ra.run_radar_engine(feed)
        top = report["ranked_tenders"][0]
        dossier = rd.build_investigator_dossier_markdown(top, report["entity_graph"]["edges"])

        self.assertTrue(dossier["safety_lint"]["safe"], dossier["safety_lint"])
        self.assertIn("2026_PRL_77", dossier["markdown"])
        self.assertIn("Section 6(1) of the RTI Act, 2005", dossier["markdown"])
        self.assertIn("Alpha Constructions Pvt Ltd", dossier["markdown"])
        self.assertIn("cost_overrun", dossier["markdown"])


if __name__ == "__main__":
    unittest.main()
