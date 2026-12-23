import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_ingest as ri


class TestRadarIngest(unittest.TestCase):
    def test_normalize_entity_strips_legal_suffixes(self):
        self.assertEqual(ri.normalize_entity("Apex Constructions Pvt. Ltd."), "apex")
        self.assertEqual(ri.normalize_entity("APEX  INFRASTRUCTURE LIMITED"), "apex")
        self.assertEqual(ri.normalize_entity("Shree Balaji Traders"), "shree balaji")

    def test_normalize_tender_derives_lakh_and_window_days(self):
        row = ri.normalize_tender_record({
            "tender_id": "2026_WB_101",
            "title": "Drainage Line Ward 7",
            "organisation": "Purulia Municipality",
            "value_inr": 485000,
            "published_date": "2026-08-01",
            "closing_date": "2026-08-06",
            "bidders": ["Alpha Constructions Pvt Ltd", "Beta Traders"],
            "winner": "Alpha Constructions Pvt Ltd",
        })
        self.assertEqual(row["id"], "2026_WB_101")
        self.assertEqual(row["ecv_lakh"], 4.85)
        self.assertEqual(row["window_days"], 5)
        self.assertEqual(row["winner_key"], "alpha")
        self.assertEqual(len(row["record_hash"]), 64)

    def test_ingest_html_tender_page(self):
        sample_html = """
        <html><body>
          <p>Tender ID: 2026_PRL_09</p>
          <p>Name of Work: Culvert Repair Ward 4</p>
          <p>Department: Purulia Zilla Parishad</p>
          <p>Closing Date: 15-09-2026</p>
          <p>Estimated Cost: Rs. 4.80 Lakhs</p>
        </body></html>
        """
        rows = ri.ingest_html_tender_page(sample_html, source_url="wbtenders.gov.in/sample")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["id"], "2026_PRL_09")
        self.assertEqual(rows[0]["ecv_lakh"], 4.8)
        self.assertEqual(rows[0]["closing_date"], "2026-09-15")

    def test_build_unified_feed_deduplicates_and_extracts_pan_from_gstin(self):
        feed = ri.build_unified_feed(
            tenders=[
                {"id": "T1", "title": "Road A", "ecv_lakh": 4.9},
                {"id": "T1", "title": "Road A Updated", "ecv_lakh": 4.9},
            ],
            entities=[
                {"name": "Alpha Constructions Pvt Ltd", "gstin": "19AABCA1234F1Z5", "directors": ["R. Sen"]},
            ],
            audits=[
                {"audit_id": "CAG-2025-12", "vendor": "Alpha Infra Ltd", "finding_summary": "Delayed execution"},
            ],
        )
        self.assertEqual(feed["counts"], {"tenders": 1, "entities": 1, "audits": 1})
        self.assertEqual(feed["entities"][0]["pan"], "AABCA1234F")
        self.assertEqual(len(feed["feed_hash"]), 64)


if __name__ == "__main__":
    unittest.main()
