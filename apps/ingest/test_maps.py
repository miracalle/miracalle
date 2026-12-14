# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.1.2"]
# ///
"""Rebuild protected aggregates from the pinned public files without overwriting them."""
import json
import unittest

import atlas
import chalco


class GeometryTests(unittest.TestCase):
    def test_boundaries_and_points(self):
        for key in atlas.SOURCES:
            rendered = json.loads(json.dumps(atlas.simplify(key)))
            self.assertTrue(rendered == json.loads((atlas.OUTPUT / f"{key}.json").read_text()),key)

    def test_suppressed_grid(self):
        self.assertTrue(json.loads(json.dumps(chalco.render())) == json.loads((atlas.OUTPUT / "chalco.json").read_text()))


if __name__ == "__main__":
    unittest.main()
