"""Build the client snapshot from the validated aggregate catalog."""
from contextlib import closing
import csv
import json
import sqlite3
import unicodedata
import re
from pathlib import Path

from seed import DATA, SOURCES, check, populate

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "packages/contracts"
ALIASES = {"Toluca de Lerdo": "Toluca", "León de los Aldama": "León",
           "Heroica Puebla de Zaragoza": "Puebla", "Culiacán Rosales": "Culiacán"}


def slug(value):
    plain = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]+", "-", plain.lower()).strip("-")


def snapshot(db):
    populate(db, DATA / "seed")
    db.row_factory = sqlite3.Row
    topics = [row[0] for row in db.execute("SELECT DISTINCT problema FROM ensu ORDER BY problema")]
    districts = {name: code for code, name in db.execute("SELECT * FROM alcaldia")}
    areas = []
    for state, area in db.execute("SELECT DISTINCT entidad,area FROM ensu ORDER BY area"):
        estimates = db.execute("""
            SELECT porcentaje AS value, ic90_inf AS low, ic90_sup AS high, precision
            FROM ensu WHERE entidad=? AND area=? ORDER BY problema""", (state, area))
        state = "Estado de México" if state == "México" else state
        name = ALIASES.get(area, area)
        areas.append(dict(name=name, label=area, state=state, id=slug(name),
                          path=f"/mx/{slug(state)}/{slug(name)}",
                          district=districts.get(area) if state == "Ciudad de México" else None,
                          metrics=[dict(row) for row in estimates]))
    check(len({a["id"] for a in areas}) == len(areas) == 91, "Áreas ambiguas")
    check(len(topics) == 10 and all(len(a["metrics"]) == 10 for a in areas), "Temas ENSU")
    check(sum(a["district"] is not None for a in areas) == 16, "Alcaldías sin asignar")
    months = [dict(row) for row in db.execute("""
        SELECT mes AS month, tema AS topic, solicitudes AS count, sin_alcaldia AS missing
        FROM locatel_cdmx ORDER BY mes,tema""")]
    boroughs = [dict(row) for row in db.execute("""
        SELECT cvegeo AS district, tema AS topic, sum(solicitudes) AS count
        FROM locatel_mes WHERE cvegeo IS NOT NULL GROUP BY cvegeo,tema ORDER BY cvegeo,tema""")]
    neighborhoods = {}
    for district, name, year, topic, count in db.execute("""
        SELECT cvegeo,colonia_datos,anio,tema,solicitudes FROM locatel_colonia
        ORDER BY cvegeo,colonia_datos,anio,tema"""):
        key = (district, name)
        place = neighborhoods.setdefault(key, dict(district=district, name=re.sub(r"\b[IiVvXx]+\b", lambda m: m[0].upper(), name.title()), years={}))
        place["years"].setdefault(year, {})[topic] = count
    check(len(neighborhoods) == 1202, "Cobertura de colonias")
    return {
        "catalog": dict(areas=areas, topics=topics, revision=SOURCES["revision"],
                        ensu=SOURCES["ensu"]["catalogo"], locatel=SOURCES["locatel"]["catalogo"]),
        "history": dict(months=months, boroughs=boroughs),
        "neighborhoods": list(neighborhoods.values()),
    }


def pilots():
    with (ROOT / "referencia/toluca-pavimentacion-2024.csv").open(encoding="utf-8-sig") as f:
        streets = [dict(folio=r["folio_srft"], work=r["intervencion"], material=r["material"], zone=r["zona_normalizada"], street=r["vialidad"], start=r["desde"],
                        end=r["hasta"], amount=r["pagado_reportado_mxn"], source=r["fuente"])
                   for r in csv.DictReader(f)]
    with (ROOT / "referencia/monterrey-lluvia-baches-2019.csv").open(encoding="utf-8-sig") as f:
        rain = [dict(month=r["mes"], count=int(r["avisos_civix"]), days=int(r["dias"]),
                     ifs=float(r["precipitacion_ifs_mm"]), era=float(r["precipitacion_era5_mm"]))
                for r in csv.DictReader(f)]
    check(len(streets) == 66 and len(rain) == 9, "Revisar pilotos")
    return dict(streets=streets, rain=rain)


def render():
    with closing(sqlite3.connect(":memory:")) as db:
        public = snapshot(db)
    public["pilots"] = pilots()
    return {OUTPUT / f"{name}.json": json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n"
            for name, value in public.items()}


if __name__ == "__main__":
    for path, data in render().items():
        path.write_text(data, encoding="utf-8")
