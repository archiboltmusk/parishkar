import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import radar_official_feeds as rof  # noqa: E402

SAMPLE_RSS = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Official Feed</title>
  <item>
    <title>CBI registers bribery case involving tender procurement</title>
    <link>/release/1</link>
    <pubDate>Thu, 24 Dec 2026 08:00:00 GMT</pubDate>
    <description>Official press release on chargesheet filed.</description>
  </item>
  <item>
    <title>Annual cultural festival schedule announced</title>
    <link>/release/2</link>
    <pubDate>Thu, 24 Dec 2026 09:00:00 GMT</pubDate>
  </item>
</channel></rss>"""

SAMPLE_ATOM = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>CAG Audit Report tabled on urban drainage works</title>
    <link href="/report/99" />
    <updated>2026-12-24T10:00:00Z</updated>
    <summary>Performance audit flags recovery due.</summary>
  </entry>
</feed>"""


class TestRadarOfficialFeeds(unittest.TestCase):
    def test_rss_parsing_and_keyword_filter(self):
        all_rows = rof.parse_feed_xml(SAMPLE_RSS, source_id="cbi", agency="CBI", only_matched=False)
        self.assertEqual(len(all_rows), 2)
        matched = rof.parse_feed_xml(SAMPLE_RSS, source_id="cbi", agency="CBI", only_matched=True)
        self.assertEqual(len(matched), 1)
        self.assertIn("bribery", matched[0]["keywords_matched"])
        self.assertIn("tender", matched[0]["keywords_matched"])
        self.assertEqual(matched[0]["evidence_tier"], "official_press_release")
        self.assertEqual(len(matched[0]["sha256"]), 64)

    def test_atom_parsing(self):
        rows = rof.parse_feed_xml(SAMPLE_ATOM, source_id="cag", agency="CAG", only_matched=True)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["url"], "/report/99")
        self.assertIn("audit", rows[0]["keywords_matched"])
        self.assertIn("recovery", rows[0]["keywords_matched"])

    def test_malformed_xml_returns_empty(self):
        self.assertEqual(rof.parse_feed_xml("<rss><broken", source_id="x", agency="X"), [])


if __name__ == "__main__":
    unittest.main()
