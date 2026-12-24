import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "build-national-risk-index.py"


def load_module():
    spec = importlib.util.spec_from_file_location("build_national_risk_index", SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestNationalRiskIndex(unittest.TestCase):
    def test_build_index_schema_and_safety(self):
        mod = load_module()
        data = mod.build_index()

        self.assertEqual(data["schema_version"], "1.0")
        self.assertIn("not findings of guilt", data["safety_note"])
        self.assertAlmostEqual(sum(data["formula"]["weights"].values()), 1.0, places=4)
        self.assertGreaterEqual(data["state_count"], 28)
        self.assertEqual(len(data["states"]), data["state_count"])

        # Sorted descending by risk_score
        scores = [r["risk_score"] for r in data["states"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        for r in data["states"]:
            self.assertGreaterEqual(r["risk_score"], 0.0)
            self.assertLessEqual(r["risk_score"], 100.0)
            self.assertIn("missing_disclosure_fields", r)

        # Input SHA-256 digests present
        self.assertIn("places/in/anomaly_audit.json", data["inputs"])
        self.assertIn("places/in/source_coverage.json", data["inputs"])
        self.assertEqual(len(data["inputs"]["places/in/anomaly_audit.json"]["sha256"]), 64)

    def test_generated_json_exists_and_valid(self):
        out = ROOT / "data" / "national-risk-index.json"
        if out.exists():
            data = json.loads(out.read_text(encoding="utf-8"))
            self.assertEqual(data["schema_version"], "1.0")
            self.assertGreaterEqual(len(data["states"]), 28)


if __name__ == "__main__":
    unittest.main()
