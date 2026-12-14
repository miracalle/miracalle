# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema==4.26.0"]
# ///
"""Exercise the API-to-web contract in memory. No public site or real reports."""
import json
import sqlite3
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = (ROOT / "apps/api/public_cases.sql").read_text()
SCHEMA = json.loads((ROOT / "packages/contracts/public-case.v1.schema.json").read_text())
Draft202012Validator.check_schema(SCHEMA)
VALIDATE = Draft202012Validator(SCHEMA)
EXAMPLE = json.loads((ROOT / "referencia/seo/case.jsonld").read_text())
PATH = urlsplit(EXAMPLE["url"]).path


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        db.executescript((ROOT / "referencia/model.sql").read_text())
        self.sql = db.execute
        for i, (topic, private) in enumerate((("bache", 0), ("violencia", 1)), 1):
            self.sql("INSERT INTO topic VALUES (?,?,?)", (topic, topic, private))
            self.sql("INSERT INTO topic_version VALUES (?,1,'{}')", (topic,))
            self.sql("INSERT INTO civic_case VALUES (?,?,0,10)", (i, topic))
            self.sql("INSERT INTO report(id,case_id,topic,version,submitted_at,narrative) VALUES (?,?,?,1,10,'PRIVADO')",
                     (i, i, topic))
            self.sql("INSERT INTO case_page VALUES (?,?,?,?,?,10,20,'moderacion',NULL,20)",
                     (i, PATH if i == 1 else "/reportes/caso-privado", EXAMPLE["name"],
                      EXAMPLE["description"], "Toluca" if i == 1 else "PRIVADO"))

    def pages(self, instant=30):
        pages = [dict(row) for row in self.sql(PUBLIC, {"as_of": instant})]
        for page in pages:
            VALIDATE.validate(page)
            self.assertNotIn("PRIVADO", json.dumps(page))
        return [(p["path"], p["robots"]) for p in pages]

    def test_one_canonical_case_and_separate_privacy_review(self):
        self.sql("INSERT INTO report(id,case_id,topic,version,submitted_at) VALUES (3,1,'bache',1,11)")
        self.assertEqual(self.pages(), [(PATH, "index,follow")])
        self.sql("UPDATE report SET topic='violencia' WHERE id=3")
        self.assertEqual(self.pages(), [])

    def test_approval_expires_when_content_changes(self):
        self.assertEqual(self.pages(19), [])
        self.sql("UPDATE case_page SET updated_at=21 WHERE case_id=1")
        self.assertEqual(self.pages(), [(PATH, "noindex,follow")])
        self.sql("UPDATE case_page SET search_approved_at=31 WHERE case_id=1")
        self.assertEqual(self.pages(), [(PATH, "noindex,follow")])
        self.assertEqual(self.pages(31), [(PATH, "index,follow")])
        self.sql("UPDATE case_page SET withdrawn_at=32 WHERE case_id=1")
        self.assertEqual(self.pages(32), [])

    def test_restricted_or_unreviewed_page_absent(self):
        self.sql("UPDATE civic_case SET restricted=1")
        self.assertEqual(self.pages(), [])
        self.sql("UPDATE case_page SET reviewer_ref=''")
        self.sql("UPDATE civic_case SET restricted=0")
        self.assertEqual(self.pages(), [])

    def test_private_fields_and_unsafe_paths_rejected(self):
        page = dict(self.sql(PUBLIC, {"as_of": 30}).fetchone())
        for extra in ({"narrative": "PRIVADO"}, {"lat": 1}, {"path": PATH + "?id=1"},
                      {"path": PATH + "/.."}, {"path": PATH + "\n"}, {"path": "//example.org"}):
            self.assertFalse(VALIDATE.is_valid({**page, **extra}))


if __name__ == "__main__":
    unittest.main()
