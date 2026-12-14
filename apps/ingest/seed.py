"""Build a read-only local catalogue with no intake, referral or publication tables."""
import csv
import json
import os
import sqlite3
import tempfile
from pathlib import Path

from prepare import DATA, SOURCES, TOPICS, check, digest

DESTINATION = DATA.parents[1] / ".local" / f"catalogo-{SOURCES['revision']}.sqlite"
TABLES = ("locatel_mes", "locatel_colonia", "ensu")


def populate(db, inputs):
    control = json.loads((inputs / "control.json").read_text(encoding="utf-8"))
    check(control["revision"] == SOURCES["revision"], "Revisión distinta")
    db.executescript((DATA / "catalog.sql").read_text(encoding="utf-8"))
    db.executemany("INSERT INTO fuente VALUES (?,?)",
                   ((key, json.dumps(item, ensure_ascii=False)) for key, item in SOURCES.items()
                    if key != "revision"))
    districts = json.loads((DATA / "alcaldias.json").read_text(encoding="utf-8"))
    db.executemany("INSERT INTO alcaldia VALUES (?,?)", districts.items())
    for table in TABLES:
        path = inputs / f"{table}.csv"
        check(digest(path) == control["sha256"][path.name], f"Verificar huella de {path.name}")
        fields = [r[1] for r in db.execute(f"PRAGMA table_info({table})")]
        slots = ",".join("?" for _ in fields)
        with path.open(encoding="utf-8", newline="") as f:
            reader = csv.reader(f, strict=True)
            check(next(reader) == fields, f"Columnas inesperadas en {table}")
            db.executemany(f"INSERT INTO {table} VALUES ({slots})",
                           ([value or None for value in row] for row in reader))
    for name in TABLES[:2]:
        topics = {r[0] for r in db.execute(f"SELECT DISTINCT tema FROM {name}")}
        check(topics == set(TOPICS.values()), "Revisar los temas de Locatel")
    monthly = db.execute("SELECT sum(solicitudes), sum(sin_alcaldia), sum(con_colonia) FROM locatel_cdmx")
    check(monthly.fetchone() == (675613, 309151, 337579), "Cobertura de Locatel")
    local = db.execute("SELECT count(*), sum(solicitudes) FROM locatel_colonia")
    check(local.fetchone() == (9565, 239799), "Cobertura de colonias")
    check(db.execute("SELECT count(*) FROM ensu").fetchone() == (910,), "Cobertura de ENSU")
    check(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "Integridad")
    check(not db.execute("PRAGMA foreign_key_check").fetchall(), "Referencias incompletas")


def build(output=DESTINATION, inputs=DATA / "seed"):
    output.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as staged:
        candidate = Path(staged) / "catalogo.sqlite"
        conn = sqlite3.connect(candidate)
        try:
            with conn:
                populate(conn, inputs)
        finally:
            conn.close()
        candidate.chmod(0o444)
        try:
            os.link(candidate, output)
        except FileExistsError:
            if output.is_symlink() or not output.is_file() or digest(candidate) != digest(output):
                raise FileExistsError(f"Se conserva el archivo existente. Elige otro destino para el corte: {output}")
    return output


if __name__ == "__main__":
    print(build())
