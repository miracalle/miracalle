# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.1.2"]
# ///
"""Simplify INEGI vector boundaries while keeping shared edges identical."""
import hashlib
import json
import math
import subprocess
from pathlib import Path

import shapely
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".tmp/source"
OUTPUT = ROOT / "packages/contracts"
BASE = "https://gaia.inegi.org.mx/wscatgeo/v2/geo/"
SOURCES = {
    "districts": ("mgem/09", "44de7357f6ac7eea5f1d351aaaaf20c726f7c0096e14f8f7b9ced24e417b915c"),
    "mexico": ("mgee/", "170c3ea5ff472f08ece97970dc90ad4ba8c6f503e33859655f315091c105cc91"),
}


def fetch(name):
    endpoint, expected = SOURCES[name]
    path = CACHE / f"{name}.json"
    if not path.exists():
        CACHE.mkdir(exist_ok=True, parents=True)
        data = subprocess.check_output(["curl", "-fsS", "--max-time", "90", BASE + endpoint])
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"{name}: cambió la fuente original, verificar la edición antes de actualizar")
    if not path.exists():
        path.write_bytes(data)
    return json.loads(data)["features"]


def projection(name):
    local = name == "districts"
    shapes = {f["properties"]["cvegeo"]: shape(f["geometry"]) for f in fetch(name)}
    keys = sorted(shapes)
    if local:
        catalog = json.loads((OUTPUT / "catalog.json").read_text())
        assert keys == sorted(a["district"] for a in catalog["areas"] if a["district"])
    else:
        assert keys == [f"{i:02}" for i in range(1, 33)]
    geoms = shapely.coverage_simplify([shapes[k] for k in keys], 0.00065 if local else 0.036)
    left, bottom, right, top = shapely.total_bounds(geoms) if local else (-117.4, 14.4, -86.5, 32.8)
    ratio = math.cos(math.radians((bottom + top) / 2))
    width = 600 if local else 1200
    scale = width / (right - left)

    def project(x, y, precision=None):
        return round(8 + (x - left) * scale, precision), round(8 + (top - y) * scale / ratio, precision)

    return shapes, keys, geoms, project, width, left, bottom


def simplify(name):
    local = name == "districts"
    shapes, keys, geoms, project, width, left, bottom = projection(name)
    vectors = []
    for code, geom in zip(keys, geoms):
        assert abs(geom.area/shapes[code].area - 1) < .03 and not geom.is_empty
        rings = []
        for part in shapely.get_parts(geom):
            if not local and (part.area < .0008 or part.bounds[0] < left):
                continue
            for ring in [part.exterior, *part.interiors]:
                points = []
                for x, y in list(ring.coords)[:-1]:
                    point = "%s,%s" % project(x, y)
                    if not points or point != points[-1]:
                        points.append(point)
                if len(points) >= 3:
                    rings.append("M" + " ".join(points) + "Z")
        assert rings
        vector = dict(code=code, path="".join(rings))
        if local:
            center = shapely.maximum_inscribed_circle(geom, tolerance=.0001).coords[0]
            vector["point"] = project(*center)
        vectors.append(vector)
    result = dict(view=f"0 0 {width+16} {project(left,bottom)[1]+8}", vectors=vectors,
                  source=BASE + SOURCES[name][0], edition="2025-12")
    if not local:
        records = json.loads((ROOT / "packages/data/localidades.json").read_text())
        boundaries = {f["properties"]["cvegeo"]: shape(f["geometry"]) for f in fetch("districts")}
        catalog = json.loads((OUTPUT / "catalog.json").read_text())
        assert set(records) == {a["id"] for a in catalog["areas"] if not a["district"]}
        result["points"] = []
        for area in catalog["areas"]:
            code = area["district"]
            if code:
                x, y = shapely.maximum_inscribed_circle(boundaries[code], tolerance=.0001).coords[0]
                label = area["name"]
            else:
                rec = records[area["id"]]
                code, label, x, y = rec["code"], rec["name"], rec["lon"], rec["lat"]
            assert shapes[code[:2]].covers(shapely.Point(x, y)), area["name"]
            result["points"].append(dict(id=area["id"], code=code, name=label, point=project(x,y,3)))
    return result


if __name__ == "__main__":
    results = {name: simplify(name) for name in SOURCES}
    for name, atlas in results.items():
        (OUTPUT / f"{name}.json").write_text(json.dumps(atlas, separators=(",", ":")) + "\n")
        print(name, len(atlas["vectors"]), atlas["view"])
