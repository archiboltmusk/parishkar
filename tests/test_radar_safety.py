import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

import radar_safety as rs


def _make_synthetic_jpeg_with_exif() -> bytes:
    """Build a minimal valid JPEG containing JFIF (APP0), EXIF (APP1), COM, and SOS."""
    soi = b"\xff\xd8"
    app0_payload = b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    app0 = b"\xff\xe0" + (len(app0_payload) + 2).to_bytes(2, "big") + app0_payload
    exif_payload = b"Exif\x00\x00GPS_LAT_23.33_CAMERA_IPHONE"
    app1 = b"\xff\xe1" + (len(exif_payload) + 2).to_bytes(2, "big") + exif_payload
    com_payload = b"Uploader: secret-user-id"
    com = b"\xff\xfe" + (len(com_payload) + 2).to_bytes(2, "big") + com_payload
    sos = b"\xff\xda\x00\x08\x01\x01\x00\x00\x3f\x00\x11\x22\x33\xff\xd9"
    return soi + app0 + app1 + com + sos


class TestRadarSafety(unittest.TestCase):
    def test_lint_factual_language_accepts_record_statements(self):
        res = rs.lint_factual_language(
            "3 of 4 bidders were disqualified in Cover 1; L1 bid was 0.2% below sanctioned ECV."
        )
        self.assertTrue(res["safe"])
        self.assertEqual(res["violations"], [])

    def test_lint_factual_language_blocks_accusatory_labels(self):
        res = rs.lint_factual_language("This corrupt scammer rigged the tender.")
        self.assertFalse(res["safe"])
        self.assertEqual(res["violations"], ["corrupt", "rigged", "scammer"])

    def test_strip_jpeg_metadata_removes_exif_and_com_keeps_jfif_and_sos(self):
        raw = _make_synthetic_jpeg_with_exif()
        cleaned = rs.strip_jpeg_metadata(raw)
        self.assertTrue(cleaned.startswith(b"\xff\xd8"))
        self.assertIn(b"JFIF", cleaned)
        self.assertNotIn(b"GPS_LAT", cleaned)
        self.assertNotIn(b"secret-user-id", cleaned)
        self.assertTrue(cleaned.endswith(b"\xff\xd9"))

    def test_snapshot_manifest_build_and_verify(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            f1 = root / "feed.json"
            f1.write_text('{"ok": true}\n', encoding="utf-8")
            manifest = rs.build_snapshot_manifest([f1], base_dir=root)
            self.assertEqual(manifest["file_count"], 1)
            self.assertTrue(rs.verify_snapshot_manifest(manifest, root)["ok"])
            f1.write_text('{"ok": false}\n', encoding="utf-8")
            check = rs.verify_snapshot_manifest(manifest, root)
            self.assertFalse(check["ok"])
            self.assertEqual(check["mismatches"], ["feed.json"])


if __name__ == "__main__":
    unittest.main()
