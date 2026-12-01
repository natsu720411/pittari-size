"""Offline unit tests. No Google credentials or network requests required."""
import importlib.util
import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("pittari_gsc", ROOT / "gsc-weekly.py")
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)


class SearchConsoleReportTests(unittest.TestCase):
    def test_28_day_periods_and_lag(self):
        now, before = module.periods(date(2026, 12, 2))
        self.assertEqual(tuple(map(str, now)), ("2026-11-02", "2026-11-29"))
        self.assertEqual(tuple(map(str, before)), ("2026-10-05", "2026-11-01"))

    def test_no_data_is_not_confused_with_api_failure(self):
        self.assertEqual(module.total({})["clicks"], 0)
        self.assertIn("データはありません", module.summary(module.total({}), module.total({})))

    def test_indexed_dimensions_and_real_metrics(self):
        data = {"rows": [{"keys": ["A4 用紙"], "clicks": 4, "impressions": 100,
                           "ctr": 0.04, "position": 8.2}]}
        index = module.indexed(data)
        self.assertEqual(index[("A4 用紙",)]["impressions"], 100)
        self.assertEqual(index[("A4 用紙",)]["position"], 8.2)

    def test_low_ctr_and_rising_impressions_are_flagged(self):
        current = {("A4 サイズ",): {"clicks": 1, "impressions": 100, "ctr": .01, "position": 6.0},
                   ("封筒",): {"clicks": 3, "impressions": 50, "ctr": .06, "position": 13.0},
                   ("unused",): {"clicks": 0, "impressions": 4, "ctr": 0.0, "position": 6.0}}
        previous = {("封筒",): {"impressions": 10}, ("A4 サイズ",): {"impressions": 95}}
        found = module.candidates(current, previous)
        self.assertEqual(len(found), 2)
        self.assertEqual(found[0][2], "低CTR")
        self.assertEqual(found[1][2], "表示回数増加")

    def test_markdown_special_characters_do_not_break_table(self):
        escaped = module.sanitize("a|b<script>[test]")
        self.assertNotIn("|", escaped.replace(r"\|", ""))
        self.assertIn(r"\<", escaped)
        self.assertIn(r"\[", escaped)

    def test_render_includes_actual_windows(self):
        now, old = module.periods(date(2026, 12, 2))
        output = module.build_report(now, old, (module.total({}), module.total({})), {"クエリ": ({}, {})})
        self.assertIn("2026-11-02", output)
        self.assertIn("2026-10-05", output)
        self.assertIn("クエリ", output)
        self.assertIn("実測", output)

    def test_api_request_is_read_only_and_uses_correct_property(self):
        class FakeResponse:
            def __enter__(self):
                return self
            def __exit__(self, exc_type, exc, traceback):
                return False
            def read(self):
                return b'{"rows":[{"keys":["A4"],"clicks":1,"impressions":10,"ctr":0.1,"position":4}]}'
        with patch.object(module, "urlopen", return_value=FakeResponse()) as fake:
            result = module.google_query("test-token", module.SITE, module.periods(date(2026, 12, 2))[0], ["query"])
            request = fake.call_args.args[0]
            self.assertTrue(request.full_url.endswith("/searchAnalytics/query"))
            self.assertIn("https%3A%2F%2Fpittari-size.vercel.app%2F", request.full_url)
            payload = json.loads(request.data)
            self.assertEqual(payload["dimensions"], ["query"])
            self.assertEqual(payload["type"], "web")
            self.assertEqual(payload["dataState"], "final")
            self.assertEqual(len(result["rows"]), 1)

    def test_main_writes_report_only_with_real_api_response(self):
        fake = [{"rows":[{"clicks": 5, "impressions": 100, "ctr": .05, "position": 9}]}, {"rows":[{"clicks": 2, "impressions": 60, "ctr": .0333, "position": 12}]}]
        fake.extend([{"rows":[{"keys":["A4"],"clicks":5,"impressions":100,"ctr":.05,"position":9}]}, {"rows":[]}] * 3)
        with tempfile.TemporaryDirectory() as folder, \
             patch.dict(os.environ, {"REPORT_DIR": folder, "GSC_SITE_URL": module.SITE}, clear=False), \
             patch.object(module, "authenticate", return_value="fake"), \
             patch.object(module, "google_query", side_effect=fake):
            self.assertEqual(module.main(), 0)
            self.assertTrue((Path(folder)/"gsc-weekly.md").exists())
            data = json.loads((Path(folder)/"gsc-weekly.json").read_text())
            self.assertEqual(data["current"]["clicks"], 5)
            self.assertEqual(data["row_counts"]["クエリ"][0], 1)

    def test_no_secrets_means_failure_without_fabricated_data(self):
        with tempfile.TemporaryDirectory() as folder, \
             patch.dict(os.environ, {"REPORT_DIR": folder, "GOOGLE_SERVICE_ACCOUNT_JSON": ""}, clear=False):
            self.assertEqual(module.main(), 1)
            self.assertFalse((Path(folder)/"gsc-weekly.md").exists())


if __name__ == "__main__":
    unittest.main()
