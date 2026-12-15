# /// script
# requires-python = ">=3.13"
# dependencies = ["numpy==2.5.5","osmium==4.4.0","pillow==13.0.0","scipy==1.18.1","shapely==2.2.0"]
# ///
"""Build local street layers and public, neighborhood-level request records from pinned originals."""
import argparse
import csv
import json
import math
import re
import unicodedata
from collections import defaultdict
from datetime import date
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory

import numpy as np
import osmium
import shapely
from PIL import Image
from scipy.ndimage import gaussian_filter
from shapely.geometry import MultiLineString, shape

from atlas import BASE, CACHE, OUTPUT, SOURCES as BORDERS
from chalco import FILES, GEO
from prepare import DATA, SOURCES, TOPICS, check, digest

OUT = OUTPUT / "cartography"
ROADS = {
    "09002": "ca2678239e785debd420759885724a6b623751d8e5510d2b936453652fa37b15",
    "09003": "c3744d52afd8a41b23a2c62ecd1ff6aed2a310d9a024b73d1836218ee7b031f1",
    "09004": "e0c7106ebc4522c6a3a5d2c70a8b4fec78ad81cec00b769128f95eb74472d3ff",
    "09005": "99d35471a0364037f1cdf79f1eba207398f21dd87dfd5dd10924a165398c038f",
    "09006": "b9a5d63e25106d95b13726711dcad5d4aafd992b2ad24c301404386cf42a5e2a",
    "09007": "671e23f8f84dc0cf0d358c5206b5ee414d3d544144817599e46959d2d9b9a78c",
    "09008": "da374e2a8379c415fed893d46864f4f14b608887c18c9d5db7a2cbd803dec079",
    "09009": "b9feddb7898acb9955d512200d006d66ba4edac30f97f4b219cef1729a3b785b",
    "09010": "f6d5c9a687d1dfacf9bf15b899d8d32c760c32e692142556f9c553edc92efc83",
    "09011": "0962d2bda68d204cfca6e832b748efe93101b1c4ad806b24aa397aead1f181bf",
    "09012": "d84ac6396bd615742cc9a37e0aa542f516f7bf461ddbf34f89b89dfd4512aec0",
    "09013": "2cfb5bf921d1a42057b8f435b64388ec33098b765752fc5098d3414374d97129",
    "09014": "fa1cb694801ebec4753f8ead0dd4cea009481ce126b1cc4da34000b36350ba4a",
    "09015": "f6094e20f395f4d42953a8ff4081df8061e6251abb60e039683fc5b8f0837476",
    "09016": "0433314767080c9329c0614a7a8ac8a5df9fa8869eda1f98485ca586f24feb78",
    "09017": "aa738291fba011f45e6b69ad6e5ee488169d5396c28551a85bb5ff44c65f8880",
    "15025": "4a4f5898a125399fdc70f021db41cf62fd3bac7083e096d79d2a5e15b526898c",
    "15106": "990964e0edd3e585b91bdda6c48837b2a02f58d0d8477f7dd67960fe38fe659d",
}
OSM = ("https://download.bbbike.org/osm/bbbike/MexicoCity/MexicoCity.osm.pbf",
       "29e67af6341fb701ee52f3cdf092aed86a4260609dd55947d3f578513767746e")
KINDS = list(TOPICS.values())
STATES = ["CERRADO", "ATENDIDO", "TURNADO", "RECIBIDO", "CANCELADO",
          "FINALIZADO", "NUEVO", "EN PROCESO", "ESPERANDO RESPUESTA", ""]
BASE_DATE = date(2022, 1, 1)
TILE = 200
LIMIT = 10


def sources():
    return {
        "districts.json": (BASE + BORDERS["districts"][0], BORDERS["districts"][1]),
        "locatel.csv": SOURCES["locatel"]["archivos"]["locatel.csv"],
        **{k: FILES[k] for k in ("luminarias.csv", "edomex.json")},
        "roads/towns-15025.json": FILES["chalco-localidades.json"],
        "roads/towns-15106.json": (GEO + "localidades/15/106/U", "6eee58449e7e78fe91ac30f173f806dca467d2d9c1311fca5bb06d3629d7e41e"),
        "roads/MexicoCity.osm.pbf": OSM,
        **{f"roads/{k}.json": (BASE + f"vialidades/{k[:2]}/{k[2:]}", v) for k, v in ROADS.items()},
    }


def project(lon, lat):
    # Local equirectangular frame. Each unit is about ten metres at 19.4° N.
    return round((lon + 100) * 10500), round((20 - lat) * 11100)


def points(coords):
    result = []
    for x, y, *_ in coords:
        p = project(x, y)
        if not result or p != result[-1]:
            result.append(p)
    return result


def path(line, x=0, y=0):
    if len(line) < 2:
        return ""
    return "M" + " ".join(f"{i-x},{j-y}" for i, j in line)


def boundaries(folder):
    polygons = {}
    for name in ("districts", "edomex"):
        for f in json.loads((folder / f"{name}.json").read_bytes())["features"]:
            code = f["properties"]["cvegeo"]
            if code in ROADS:
                polygons[code] = shape(f["geometry"])
    check(polygons.keys() == ROADS.keys(), "Faltan límites municipales")
    return polygons


def draw_borders(polygons):
    return {key: [points(part.exterior.coords) for part in shapely.get_parts(value.simplify(.00025))]
            for key, value in polygons.items()}


def roads(folder):
    tiles = {}
    streets = []
    names, junctions = {}, []
    for code in ROADS:
        ends = defaultdict(dict)
        segments = defaultdict(list)
        for f in json.loads((folder / "roads" / f"{code}.json").read_bytes())["features"]:
            p = f["properties"]
            check(p["cve_ent"] + p["cve_mun"] == code, "Vialidad fuera del municipio")
            key = (p["tipovial"], p["nomvial"].strip(), p["cve_loc"], p["cvevial"])
            for geom in shapely.get_parts(shape(f["geometry"])):
                line = points(geom.coords)
                if len(line) >= 2:
                    segments[key].append(line)
        for (kind, name, _, _), lines in sorted(segments.items()):
            major = kind in {"Eje Vial", "Periférico", "Viaducto", "Autopista", "Circuito", "Calzada", "Carretera"}
            rank = 2 if major else int(kind in {"Avenida", "Boulevard", "Bulevar", "Paseo", "Diagonal", "Eje vial"})
            merged = shapely.line_merge(MultiLineString(lines))
            label = {"Avenida": "Av.", "Calzada": "Calz.", "Boulevard": "Blvd.",
                     "Calle": "", "Eje Vial": "Eje"}.get(kind, kind)
            title = (label + " " + name).strip()
            known = bool(name) and name.lower() not in {"ninguno", "sin nombre", "sin dato", "ninguna"}
            if known:
                index = names.setdefault(title, len(names))
                for segment in lines:
                    for point in (segment[0], segment[-1]):
                        ends[point][index] = rank
            for line in shapely.get_parts(merged):
                xy = [(int(a), int(b)) for a, b in line.simplify(.8).coords]
                left, top, right, bottom = (int(v) for v in line.bounds)
                x, y = ((left + right)//(2*TILE))*TILE, ((top + bottom)//(2*TILE))*TILE
                tile = tiles.setdefault((x, y), [[left, top, right, bottom], x, y, [], [], []])
                b = tile[0]
                tile[0] = [min(b[0], left), min(b[1], top), max(b[2], right), max(b[3], bottom)]
                tile[3+rank].append(path(xy, x, y))
                if line.length < 9 or not known:
                    continue
                n = max(1, int(line.length / (82 if rank else 130)))
                for j in range(n):
                    p = line.length * (j + .5) / n
                    anchor = line.interpolate(p)
                    a, b = line.interpolate(max(0, p-12)), line.interpolate(p+12)
                    angle = round(math.degrees(math.atan2(b.y-a.y, b.x-a.x)) + 90) % 180 - 90
                    streets.append([index, round(anchor.x), round(anchor.y), angle, rank, round(line.length)])
        for point, identifiers in ends.items():
            if len(identifiers) > 1:
                first, second = sorted(identifiers, key=identifiers.get, reverse=True)[:2]
                junctions.append([*point, first, second])
        print(code, len(segments), "vialidades", flush=True)
    towns = []
    for code in ("15025", "15106"):
        rows = json.loads((folder / "roads" / f"towns-{code}.json").read_bytes())["datos"]
        for town in rows:
            check(town["cvegeo"].startswith(code) and town["ambito"] == "URBANO", "Localidad fuera del municipio")
            towns.append([town["nomgeo"], *project(float(town["longitud"]), float(town["latitud"])), code])
    return dict(towns=towns, junctions=junctions, names=list(names), labels=sorted(streets, key=lambda s: (-s[4], -s[5])),
                tiles=[[box, x, y, "".join(a), "".join(b), "".join(c)]
                       for box, x, y, a, b, c in tiles.values()])


def landscape(file, polygons):
    geometry = osmium.geom.WKBFactory()
    parks, water, places = [], [], []
    inside = shapely.union_all([v for k, v in polygons.items() if k.startswith("09")])
    shapely.prepare(inside)
    for obj in osmium.FileProcessor(file).with_areas():
        if obj.is_node() and obj.tags.get("place") in {"neighbourhood", "quarter", "suburb"}:
            name = obj.tags.get("name")
            x, y = obj.location.lon, obj.location.lat
            if name and len(name) < 44 and shapely.intersects_xy(inside, x, y):
                places.append([name.removeprefix("Colonia "), *project(x, y)])
        if not obj.is_area():
            continue
        tags = obj.tags
        if tags.get("natural") == "water" or tags.get("waterway") == "riverbank":
            target = water
        elif tags.get("leisure") in {"park", "garden", "golf_course", "nature_reserve", "recreation_ground"} or \
                tags.get("landuse") in {"forest", "grass", "meadow", "recreation_ground"} or \
                tags.get("natural") in {"wood", "grassland", "scrub"}:
            target = parks
        else:
            continue
        geom = shapely.from_wkb(geometry.create_multipolygon(obj))
        for poly in shapely.get_parts(geom.simplify(.000055)):
            if poly.area < .00000008:
                continue
            rings = [points(ring.coords) for ring in [poly.exterior, *poly.interiors]]
            svg = "".join(path(r) + "Z" for r in rings if len(r) >= 4)
            if svg:
                target.append(svg)
    check(len(parks) > 300 and len(places) > 300 and water, "Extracto incompleto")
    return dict(parks=parks, water=water, labels=places,
                attribution="© OpenStreetMap contributors", license="https://opendatacommons.org/licenses/odbl/1-0/",
                source=OSM[0], sha256=OSM[1])


def day(text):
    return (date.fromisoformat(text) - BASE_DATE).days + 1


def label(text):
    title = re.sub(r"\b[IiVvXx]+\b", lambda m: m[0].upper(), text.title())
    return re.sub(r"(?<= )\b(?:De|Del|Las|Los|Y|La|El)\b", lambda m: m[0].lower(), title)


def requests(folder, polygons):
    codes = {unicodedata.normalize("NFD", name.upper()).encode("ascii", "ignore").decode(): code
             for code, name in json.loads((DATA / "alcaldias.json").read_text()).items()}
    with (DATA / "seed/locatel_colonia.csv").open(encoding="utf-8-sig", newline="") as stream:
        allowed = {(r["cvegeo"], r["colonia_datos"], r["tema"]) for r in csv.DictReader(stream) if r["anio"] == "2022"}
    groups = defaultdict(list)
    for polygon in polygons.values():
        shapely.prepare(polygon)

    def add(code, name, kind, x, y, opened, closed, status):
        try:
            lon, lat = float(x), float(y)
        except ValueError:
            return
        if not math.isfinite(lon + lat) or not shapely.intersects_xy(polygons[code], lon, lat):
            return
        groups[code, name, kind].append((project(lon, lat), [opened, closed if closed >= opened else 0, STATES.index(status)]))

    with (folder / "locatel.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        header = next(reader)
        fields = [header.index(f) for f in ("fecha_solicitud", "tema_solicitud", "alcaldia", "colonia_datos",
                                           "longitud", "latitud", "fecha_concluido", "estatus")]
        for row in reader:
            if not row[fields[0]].startswith("2022-"):
                continue
            start, subject, district, name, x, y, end, status = (row[i].strip() for i in fields)
            code, kind = codes.get(district), TOPICS.get(subject)
            if (code, name, kind) in allowed:
                add(code, name, kind, x, y, day(start), 0 if end in ("NA", "") else day(end), status)
    with (folder / "luminarias.csv").open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream, strict=True):
            add("15025", row["COMUNIDAD DEL SERVICIO"].strip(), "alumbrado", row["LONGITUD"], row["LATITUD"],
                0, 0, row["ESTATUS"])

    locations = defaultdict(list)
    for (code, name, kind), rows in groups.items():
        if len(rows) >= LIMIT and name:
            locations[code, name].extend(p for p, _ in rows)
    zones = []
    for (code, name), coords in sorted(locations.items()):
        # One shared anchor per neighborhood. Never export source point coordinates or row identifiers.
        x, y = (round(median(values) / 25) * 25 for values in zip(*coords))
        records = {}
        for kind in KINDS:
            data = groups[code, name, kind]
            if len(data) >= LIMIT:
                records[kind] = sorted((r for _, r in data), reverse=True)
        zones.append(dict(code=code, name=label(name), x=x, y=y, records=records))
    return zones


def heatmaps(zones, output):
    # Smooth the counts of requests at the same public anchors as the list, never the raw points.
    frames = {}
    for key in ("all", *KINDS):
        samples = [(z["x"], z["y"], sum(len(rows) for k, rows in z["records"].items() if key in (k, "all")))
                   for z in zones]
        samples = [(x, y, n) for x, y, n in samples if n]
        left, top = (min(axis) - 140 for axis in list(zip(*samples))[:2])
        width, height = (max(axis) - start + 140 for axis, start in zip(zip(*samples), (left, top)))
        step = 4
        weights = np.zeros((math.ceil(height/step), math.ceil(width/step)), dtype=np.float32)
        for x, y, n in samples:
            weights[round((y-top)/step), round((x-left)/step)] += n
        density = gaussian_filter(weights, sigma=32/step, mode="constant")
        peaks = [density[round((y-top)/step), round((x-left)/step)] for x, y, _ in samples]
        cap = float(np.percentile(peaks, 95))
        pixels = np.rint(255 * np.clip(density / cap, 0, 1) ** .63).astype(np.uint8)
        colors = np.array([[0, 20, 128, 254, 0], [24, 27, 130, 252, 34], [56, 0, 184, 237, 98],
                           [98, 15, 217, 180, 142], [135, 212, 228, 62, 162], [168, 255, 210, 38, 184],
                           [208, 255, 105, 28, 206], [235, 248, 48, 54, 224], [255, 200, 17, 76, 240]])
        rgba = np.array([np.interp(np.arange(256), colors[:, 0], channel) for channel in colors.T[1:]],
                        dtype=np.uint8).T
        image = Image.fromarray(pixels)
        image.putpalette(rgba[:, :3].tobytes())
        image.save(output / f"{key}.png", transparency=rgba[:, 3].tobytes(), optimize=True)
        frames[key] = [left-step/2, top-step/2, image.width*step, image.height*step]
    return frames


def write(output, name, doc):
    (output / name).write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + "\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=CACHE)
    parser.add_argument("--sources", action="store_true")
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--only", choices=["streets", "landscape", "requests"])
    args = parser.parse_args()
    if args.sources:
        print(json.dumps(sources(), indent=2))
        return
    for name, (_, checksum) in sources().items():
        check(digest(args.source / name) == checksum, f"{name}: verificar edición antes de publicar")
    if not args.verify:
        OUT.mkdir(exist_ok=True)
        generate(args, OUT)
        return
    with TemporaryDirectory() as temp:
        output = Path(temp)
        generate(args, output)
        if not args.only:
            check({p.name for p in output.iterdir()} == {p.name for p in OUT.iterdir() if not p.name.startswith(".")},
                  "Archivos cartográficos inesperados")
        for file in output.iterdir():
            check(digest(file) == digest(OUT / file.name), f"{file.name}: no coincide con las fuentes")
        print("Cartografía verificada")


def generate(args, output):
    polygons = boundaries(args.source)
    if args.only in (None, "requests"):
        zones = requests(args.source, polygons)
        frames = heatmaps(zones, output)
        write(output, "requests.json", dict(zones=zones, frames=frames, limits=draw_borders(polygons)))
        for code in ("09", "15"):
            selected = [z for z in zones if z["code"].startswith(code)]
            print(code, len(selected), "zonas", sum(len(rows) for z in selected for rows in z["records"].values()),
                  "solicitudes", flush=True)
    if args.only in (None, "landscape"):
        write(output, "openstreetmap.json", landscape(args.source / "roads/MexicoCity.osm.pbf", polygons))
    if args.only in (None, "streets"):
        geometry = roads(args.source)
        write(output, "junctions.json", geometry.pop("junctions"))
        write(output, "inegi.json", geometry)


if __name__ == "__main__":
    main()
