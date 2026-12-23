import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_timing as rt


class TestRadarTiming(unittest.TestCase):
    def test_flags_new_company_pre_event_and_last_hour_corrigendum(self):
        tenders = [
            {
                "id": "T-501",
                "published_date": "2026-08-10",
                "closing_date": "2026-08-20",
                "winner": "Fresh Infra Pvt Ltd",
            }
        ]
        entities = [
            {"name": "Fresh Infra Pvt Ltd", "incorporation_date": "2026-07-15"},
        ]
        pre_events = [
            {
                "tender_id": "T-501",
                "event_type": "land_transfer",
                "event_date": "2026-07-28",
                "entity_name": "Fresh Infra Pvt Ltd",
            }
        ]
        corrigendums = [
            {
                "tender_id": "T-501",
                "edit_date": "2026-08-18",
                "clause_changed": "eligibility_turnover",
            }
        ]
        alerts = rt.detect_timing_and_corrigendum_alerts(
            tenders, entities=entities, corrigendums=corrigendums, pre_events=pre_events
        )
        types = {a["alert_type"] for a in alerts}
        self.assertEqual(
            types,
            {"newly_incorporated_winner", "pre_announcement_event", "last_hour_corrigendum"},
        )


if __name__ == "__main__":
    unittest.main()
