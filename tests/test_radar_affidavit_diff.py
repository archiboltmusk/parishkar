import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_affidavit_diff as rad


class TestRadarAffidavitDiff(unittest.TestCase):
    def test_party_blind_affidavit_diff_flags_growth_and_new_charges(self):
        rows = [
            {
                "name": "Candidate A",
                "party": "Party X",
                "constituency": "Purulia",
                "year": 2021,
                "assets_inr": 5_000_000,
                "liabilities_inr": 500_000,
                "criminal_cases": 1,
                "serious_charges": 0,
                "source_url": "eci.gov.in/affidavit/2021",
            },
            {
                "name": "Candidate A",
                "party": "Party X",
                "constituency": "Purulia",
                "year": 2026,
                "assets_inr": 15_000_000,
                "liabilities_inr": 1_000_000,
                "criminal_cases": 2,
                "serious_charges": 1,
                "source_url": "eci.gov.in/affidavit/2026",
            },
        ]
        diffs = rad.compute_all_affidavit_diffs(rows)
        self.assertEqual(len(diffs), 1)
        d = diffs[0]
        self.assertEqual(d["asset_growth_pct"], 200.0)
        self.assertEqual(d["criminal_cases_delta"], 1)
        self.assertEqual(d["serious_charges_delta"], 1)
        self.assertTrue(any("declared_asset_growth" in f for f in d["flags"]))
        self.assertTrue(any("new_serious_charges" in f for f in d["flags"]))

    def test_conflict_of_interest_links_disclosure_preceding_award(self):
        disclosures = [
            {
                "entity_name": "Sample Alpha Works Pvt Ltd",
                "type": "political_donation",
                "date": "2026-07-01",
                "amount_inr": 2_500_000,
                "recipient": "Demo Party Y",
                "source_url": "eci.gov.in/disclosures",
            }
        ]
        contracts = [
            {
                "id": "T-900",
                "winner": "Sample Alpha Works Ltd",
                "published_date": "2026-08-15",
                "ecv_lakh": 45.0,
                "source_url": "wbtenders.gov.in/900",
            },
            {
                "id": "T-OLD",
                "winner": "Sample Alpha Works Ltd",
                "published_date": "2024-01-01",
                "ecv_lakh": 10.0,
            },
        ]
        links = rad.link_conflicts_of_interest(disclosures, contracts, max_days=180)
        self.assertEqual(len(links), 1)
        self.assertEqual(links[0]["contract_id"], "T-900")
        self.assertEqual(links[0]["days_apart"], 45)


if __name__ == "__main__":
    unittest.main()
