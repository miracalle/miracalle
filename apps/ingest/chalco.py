# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.1.2"]
# ///
"""Aggregate Chalco's public work logs. Only export non-identifying statistics."""
import csv
import json
import math
import subprocess
from collections import Counter
from datetime import datetime

from shapely import get_parts
from shapely.geometry import shape, Point

from atlas import CACHE, OUTPUT
from prepare import check, digest

PORTAL = "https://datosabiertos.chalco.gob.mx/wp-content/uploads/2026/06/"
GEO = "https://gaia.inegi.org.mx/wscatgeo/v2/"
FILES = {
    "chalco.csv": (PORTAL + "Reportes-Bacheo_2025-2026.csv", "8a34a00a2fa675776e4e696fa0b75387b2deaf6e988b884c5213e2d4db0a1730"),
    "luminarias.csv": (PORTAL + "Reportes-Luminarias_2025-2026.csv", "313ac881bd95727229660ebc3b031dad58cafcd52e53c21d1afbe109fb33d988"),
    "edomex.json": (GEO + "geo/mgem/15", "06a6a751d37633af87490b316f149582c94a89b17584a03d9a09345351c8ed42"),
    "chalco-localidades.json": (GEO + "localidades/15/025/U", "a93aca64d18438e15a82041ff3859b6ac00b4771e0dfe383385a7f557f100824"),
}


def fetch(name):
    url, expected = FILES[name]
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(exist_ok=True, parents=True)
        subprocess.run(["curl", "-fsS", "--max-time", "90", "--remove-on-error", url, "-o", path], check=True)
    check(digest(path) == expected, f"{name}: nueva versión, verificar la fuente y la fecha")
    return path


def aggregate(name, geom):
    statuses, cells, years = Counter(), Counter(), Counter()
    keys = set()
    incomplete = outside = 0
    with fetch(name).open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, strict=True)
        for row in reader:
            key = row["FOLIO"].strip()
            check(key and key not in keys, "Folio vacío o duplicado")
            keys.add(key)
            statuses[row["ESTATUS"] or "Sin estatus"] += 1
            if "FECHA ALTA" in row:
                years[datetime.strptime(row["FECHA ALTA"], "%d/%m/%Y %H:%M").year] += 1
            if not row["LATITUD"] or not row["LONGITUD"]:
                incomplete += 1
                continue
            x, y = float(row["LONGITUD"]), float(row["LATITUD"])
            if geom.covers(Point(x, y)):
                cells[round(x*100), round(y*100)] += 1
            else:
                outside += 1
    check(len(keys) == incomplete + outside + sum(cells.values()), "Conteos de ubicación")
    return dict(total=len(keys), statuses=statuses, missing=incomplete, outside=outside, years=years), cells


def render():
    features = json.loads(fetch("edomex.json").read_text())["features"]
    geom, = [shape(f["geometry"]) for f in features if f["properties"]["cvegeo"] == "15025"]
    towns = json.loads(fetch("chalco-localidades.json").read_text())["datos"]
    anchors = [(r["nomgeo"], float(r["longitud"]), float(r["latitud"])) for r in towns]
    lights, cells = aggregate("luminarias.csv", geom)
    roads, sparse = aggregate("chalco.csv", geom)
    check(lights["total"] == 1204 and roads["total"] == 75 and max(sparse.values()) < 10, "Revisar cortes")
    check(roads["years"] == {2025:59, 2026:16} and not lights["years"], "Cobertura por año")
    ratio = math.cos(math.radians(19.24))

    def project(x, y):
        return round((x + 99) * 3000, 2), round((19.34 - y) * 3000 / ratio, 2)

    rings = []
    for part in get_parts(geom.simplify(.00025)):
        rings.append("M" + " ".join("%s,%s" % project(x, y) for x, y in part.exterior.coords) + "Z")
    grid = []
    for (lon, lat), n in cells.most_common():
        if n < 10:
            continue
        x, y = lon / 100, lat / 100
        town = min(anchors, key=lambda a: math.hypot((x-a[1])*ratio, y-a[2]))
        grid.append(dict(x=project(x,y)[0],y=project(x,y)[1],lat=y,lon=x,count=n,near=town[0]))
    check(len(grid) == 40 and sum(g["count"] for g in grid) == 1001, "Celdas y cobertura")
    return dict(roads=roads, lights=lights, cells=grid, boundary="".join(rings),
                source=FILES["edomex.json"][0], localities=FILES["chalco-localidades.json"][0])


if __name__ == "__main__":
    data = render()
    (OUTPUT / "chalco.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("Chalco", len(data["cells"]), "celdas publicables")
