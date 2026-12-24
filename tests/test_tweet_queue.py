import datetime as dt
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "tools"))
import tweet_queue as tq  # noqa: E402


class TestTweetQueue(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 24, 3, 30, tzinfo=dt.timezone.utc)

    def _rep(self, rid, days_ago, category="garbage", status="open", severity="minor", ward=5, upvotes=2):
        created = (self.now - dt.timedelta(days=days_ago)).isoformat()
        return {
            "id": rid,
            "category": category,
            "status": status,
            "severity": severity,
            "ward": ward,
            "upvotes": upvotes,
            "created_at": created,
        }

    def test_stages_and_filtering(self):
        reports = [
            self._rep("too-new", 3),
            self._rep("resolved", 10, status="resolved"),
            self._rep("sensitive", 12, category="encroachment"),
            self._rep("day7", 7, upvotes=3),
            self._rep("day15", 15, severity="severe", upvotes=1),
            self._rep("day32", 32, severity="critical", upvotes=5),
        ]
        out = tq.select_candidates(reports, {}, self.now, limit=5)
        self.assertEqual([x["id"] for x in out], ["day32", "day15", "day7"])
        self.assertEqual([x["stage"] for x in out], ["30d", "14d", "7d"])
        for item in out:
            self.assertTrue(item["intent_url"].startswith("https://x.com/intent/tweet?text="))
            self.assertLessEqual(len(item["text"]), 280)

    def test_dedupe_and_daily_cap(self):
        reports = [
            self._rep("r1", 8),
            self._rep("r2", 9),
            self._rep("r3", 10),
            self._rep("r4", 11),
            self._rep("already-7d", 8),
            self._rep("upgrade-14d", 16),
        ]
        state = {"already-7d": "7d", "upgrade-14d": "7d"}
        out = tq.select_candidates(reports, state, self.now, limit=3)
        self.assertEqual(len(out), 3)
        ids = [x["id"] for x in out]
        self.assertNotIn("already-7d", ids)
        self.assertEqual(ids[0], "upgrade-14d")
        self.assertEqual(out[0]["stage"], "14d")


if __name__ == "__main__":
    unittest.main()
