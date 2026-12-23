import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_anomaly as ra
import radar_ingest as ri


class TestRadarAnomaly(unittest.TestCase):
    def test_scan_single_vendor_specs_flags_brand_and_geo_locks(self):
        hits = ra.scan_single_vendor_specs({
            "title": "Supply of Streetlights",
            "spec_text": "Make: LuminX Pro 50W only. Bidders must have same district experience only.",
        })
        self.assertEqual(len(hits), 2)
        self.assertTrue(any("brand_or_make_lock" in h for h in hits))
        self.assertTrue(any("geographic_lock" in h for h in hits))

    def test_build_entity_graph_detects_shared_director_and_address_co_bidders(self):
        entities = [
            {"name": "Alpha Constructions Pvt Ltd", "directors": ["S. Das"], "address": "12 Station Road, Purulia"},
            {"name": "Beta Traders", "directors": ["S. Das"], "address": "12 Station Road, Purulia"},
        ]
        tenders = [
            {"id": "T-10", "bidders": ["Alpha Constructions Pvt Ltd", "Beta Traders"], "winner": "Alpha Constructions Pvt Ltd"},
        ]
        graph = ra.build_entity_graph(entities, tenders)
        self.assertEqual(graph["edge_count"], 2)
        self.assertIn("T-10", graph["tender_alerts"])
        self.assertTrue(any("shared_director" in a for a in graph["tender_alerts"]["T-10"]))

    def test_detect_cross_sector_outliers_flags_overrun_price_and_audit(self):
        tenders = [
            {
                "id": "T-20",
                "ecv_lakh": 10.0,
                "final_lakh": 14.5,
                "unit_price": 450,
                "benchmark_unit_price": 200,
                "winner": "Alpha Constructions Pvt Ltd",
            }
        ]
        audits = [
            {"audit_id": "CAG-2025-44", "vendor": "Alpha Infra Limited", "finding_summary": "Substandard bitumen"},
        ]
        alerts = ra.detect_cross_sector_outliers(tenders, audits)
        self.assertEqual(len(alerts["T-20"]), 3)
        self.assertTrue(any("cost_overrun" in a for a in alerts["T-20"]))
        self.assertTrue(any("benchmark_price_outlier" in a for a in alerts["T-20"]))
        self.assertTrue(any("CAG-2025-44" in a for a in alerts["T-20"]))

    def test_run_radar_engine_ranks_high_risk_first(self):
        feed = ri.build_unified_feed(
            tenders=[
                {
                    "id": "T-HIGH",
                    "title": "Ward 5 Drain",
                    "department": "Municipality",
                    "ecv_lakh": 4.9,
                    "final_lakh": 6.4,
                    "window_days": 5,
                    "bids_lakh": [4.88, 5.10, 5.32],
                    "bidders": ["Alpha Constructions", "Beta Traders", "Gamma Works"],
                    "winner": "Alpha Constructions",
                    "disqualified_count": 3,
                    "spec_text": "Strict proprietary OEM authorized dealer only",
                },
                {
                    "id": "T-CLEAN",
                    "title": "Park Bench Painting",
                    "department": "Municipality",
                    "ecv_lakh": 2.0,
                    "window_days": 21,
                    "bids_lakh": [1.72, 1.85, 2.05, 2.18],
                    "bidders": ["Delta", "Epsilon", "Zeta", "Eta"],
                    "winner": "Delta",
                    "disqualified_count": 0,
                },
            ],
            entities=[
                {"name": "Alpha Constructions", "directors": ["R. Roy"]},
                {"name": "Beta Traders", "directors": ["R. Roy"]},
            ],
        )
        report = ra.run_radar_engine(feed)
        self.assertEqual(report["ranked_tenders"][0]["id"], "T-HIGH")
        self.assertGreaterEqual(report["ranked_tenders"][0]["triage_score"], 80)
        self.assertEqual(report["ranked_tenders"][1]["triage_score"], 0)


if __name__ == "__main__":
    unittest.main()
