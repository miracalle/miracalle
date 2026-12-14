import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path

from prepare import DATA, digest, prepare
from seed import build


class SeedTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.dest = self.root / "catalog.sqlite"

    def test_repeatable_isolated_snapshot(self):
        before = digest(build(self.dest))
        self.assertEqual(before, digest(build(self.dest)))
        db = sqlite3.connect(self.dest.as_uri() + "?mode=ro", uri=True)
        self.addCleanup(db.close)
        q = db.execute
        self.assertEqual({r[0] for r in q("SELECT name FROM sqlite_master WHERE type='table'")},
                         {"fuente", "alcaldia", "ensu", "locatel_mes", "locatel_colonia"})
        self.assertEqual(q("SELECT count(*),count(distinct mes) FROM locatel_cdmx").fetchone(), (344, 43))
        self.assertEqual(q("SELECT sum(solicitudes) FROM locatel_cdmx WHERE tema='bacheo'").fetchone(), (67385,))
        self.assertEqual(q("SELECT count(distinct cvegeo),min(solicitudes) FROM locatel_colonia").fetchone(), (16, 10))
        self.assertFalse(q("""
          WITH district AS (SELECT substr(mes,1,4) AS anio,cvegeo,tema,sum(con_colonia) AS n
                            FROM locatel_mes GROUP BY 1,2,3)
          SELECT 1 FROM locatel_colonia LEFT JOIN district USING(anio,cvegeo,tema)
          GROUP BY anio,cvegeo,tema HAVING max(n) IS NULL OR sum(solicitudes)>max(n)
        """).fetchall())
        self.assertEqual(q("SELECT count(*) FROM (SELECT entidad,area FROM ensu GROUP BY 1,2 HAVING count(*)=10)").fetchone(), (91,))
        self.assertEqual(q("SELECT count(*) FROM ensu WHERE area='La Laguna'").fetchone(), (10,))
        self.assertEqual(q("SELECT count(*) FROM ensu WHERE precision='baja'").fetchone(), (1,))
        self.assertEqual(q("SELECT porcentaje,ic90_inf,ic90_sup FROM ensu WHERE fila=619").fetchone(),
                         (96.34, 93.66, 99.01))

    def test_reject_altered_source_and_snapshot(self):
        (self.root / "locatel.csv").write_bytes(b"unexpected")
        with self.assertRaisesRegex(ValueError, "Versión"):
            prepare(self.root, self.root / "out")
        self.assertFalse((self.root / "out").exists())
        files = shutil.copytree(DATA / "seed", self.root / "modified")
        with (files / "ensu.csv").open("a", encoding="utf-8") as f:
            f.write("extra\n")
        with self.assertRaisesRegex(ValueError, "huella"):
            build(self.dest, files)
        self.assertFalse(self.dest.exists())

    def test_preserve_unrelated_database(self):
        self.dest.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            build(self.dest)
        self.assertEqual(self.dest.read_bytes(), b"existing")


if __name__ == "__main__":
    unittest.main()
