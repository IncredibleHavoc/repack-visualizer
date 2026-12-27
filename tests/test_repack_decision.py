"""Offline regression checks against the published Repack JSON and frozen Rev4.1 engine."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'python'))
from decision_candidate import generate

ROOT = Path(__file__).resolve().parents[1]

class DecisionGeneratorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'packouts.json').read_text(encoding='utf-8'))

    def test_known_sku_r20(self):
        result = generate(self.data, '418810', 'R', 20)
        self.assertEqual(result['result'], 'NOMINAL_LAYOUT_FOUND')
        self.assertEqual(result['layout']['q'], 20)
        self.assertEqual(result['suggested_qty'], 24)
        self.assertEqual(result['wms_assignment'], 'R22')
        self.assertTrue(result['requires_physical_verification'])

    def test_suggested_capacity_agrees(self):
        for sku, box in [('418810', 'R'), ('409771', 'R'), ('305857', 'X')]:
            target = self.data['items'][sku]['modes'][box]['suggested']['q']
            result = generate(self.data, sku, box, target)
            self.assertEqual(result['layout']['q'], target)

    def test_impossible_without_compression(self):
        result = generate(self.data, '418810', 'R', 10000)
        self.assertEqual(result['result'], 'NO_NOMINAL_CANDIDATE')
        self.assertIsNone(result['layout'])

    def test_missing_sku(self):
        with self.assertRaises(ValueError):
            generate(self.data, '00000', 'R', 20)

if __name__ == '__main__':
    unittest.main()
