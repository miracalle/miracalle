# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.1.2", "pyshp==2.3.1"]
# ///
"""Build a small, joined vector map per state from the matching INEGI frame."""
import argparse
import io
import json
from collections import defaultdict
from zipfile import ZipFile

import shapefile
import shapely
from shapely.geometry import MultiPolygon, shape

from urban import OUTPUT, check, original, save

MAP_2024 = ("municipalShapes", "6f0101fade017742934e008da93d6464621ddf2547c5d9e59d60da7607a58419", 300_000_000)
ARCHIVE = ("boundariesFile", "98ccee5e796da1e00a3c6fa3d7d821d16b8cc407a16d782f9ce0d072b9dfcac7", 270_000_000)


def features(archive, kind):
    base = "conjunto_de_datos/00" + kind
    with ZipFile(archive) as source:
        projection = source.read(base+".prj").upper().replace(b"_", b"")
        check(b"MEXICOITRF2008LCC" in projection and b"LAMBERTCONFORMALCONIC" in projection,
              "Revisar la proyección del censo")
        encoding = {b"UTF-8":"utf8", b"88591":"latin1"}[source.read(base+".cpg").strip()]
        files = {ext: io.BytesIO(source.read(base+"."+ext)) for ext in ("dbf","shp","shx")}
    data = {}
    with shapefile.Reader(encoding=encoding, **files) as db:
        for item in db.iterShapeRecords():
            key = item.record["CVEGEO"]
            polygon = shape(item.shape.__geo_interface__)
            check(key not in data and polygon.is_valid and not polygon.is_empty, "Geometría original inválida")
            data[key] = polygon
    return data


def largest(geometry):
    return max(shapely.get_parts(geometry), key=lambda p:p.area)


def joined(group, grid):
    # Redrawing each outline separately creates visible gaps along shared edges.
    snapped = shapely.set_precision(group, grid)
    net = shapely.union_all(shapely.boundary(snapped), grid_size=grid)
    faces = shapely.get_parts(shapely.polygonize([net]))
    index = shapely.STRtree(group)
    by_area = [[] for _ in group]
    for face in faces:
        hits = index.query(face.representative_point(), predicate="within")
        if len(hits):
            by_area[min(hits)].append(face)
    return [shapely.coverage_union_all(parts) for parts in by_area]


def valid(group):
    return all(shapely.is_valid(group)) and not any(shapely.is_empty(group)) and shapely.coverage_is_valid(group)


def lines(ring, grid):
    coords = [(round(x/grid), -round(y/grid)) for x,y in list(ring.coords)[:-1]]
    x,y = coords[0]
    parts = [f"M{x} {y}l"]
    for i,j in coords[1:]:
        if (x,y) != (i,j):
            parts.append(f"{i-x} {j-y} ")
            x,y = i,j
    check(len(parts)>=3, "Contorno degenerado")
    return "".join(parts).strip()+"Z"


def bounds(box, grid):
    left,bottom,right,top = box
    return [round(n/grid) for n in (left,-top,right-left,top-bottom)]


def vector(code, geom, grid):
    rings = (r for p in shapely.get_parts(geom) for r in (p.exterior, *p.interiors))
    return dict(code=code, box=bounds(largest(geom).bounds, grid),
                path="".join(lines(r,grid) for r in rings))


def map_sheet(code, shapes):
    keys = sorted(shapes)
    originals = [shapes[k] for k in keys]
    major = [largest(g) for g in originals]
    l,b,r,t = shapely.total_bounds(major)
    span = max(r-l, t-b)
    inset = .025*span
    frame = (l-inset,b-inset,r+inset,t+inset)
    # Tiny and remote offshore islands are omitted from the diagram, never from the data.
    group = [MultiPolygon([p for p in shapely.get_parts(g) if p.area >= maxpart.area or
                           p.area>(span/1200)**2 and shapely.box(*frame).covers(p)])
             for g,maxpart in zip(originals,major)]
    for grid in (max(1,round(span/40000)), 3, 1, 0.1):
        connected = joined(group,grid)
        if valid(connected) and max(abs(shapely.area(connected)/shapely.area(group)-1))<.01:
            break
    else:
        raise ValueError("Revisar la topología de "+code)
    tol = span/(390 if code=="00" else 230)
    for _ in range(12):
        simplified = shapely.coverage_simplify(connected, tol)
        delta = max(abs(shapely.area(simplified)/shapely.area(group)-1))
        if delta<=.045 and valid(simplified):
            break
        tol *= .66
    else:
        raise ValueError("Revisar la simplificación de "+code)
    print(code,len(keys),grid,round(tol),shapely.count_coordinates(simplified),f"{delta:.2%}",flush=True)
    parts = [vector(k,g,grid) for k,g in zip(keys,simplified)]
    anchors = {}
    for item, geom in zip(parts, simplified):
        x,y,w,h = item["box"]
        piece = largest(geom)
        if not piece.contains(shapely.Point((x+w/2)*grid, -(y+h/2)*grid)):
            point = piece.representative_point()
            anchors[item["code"]] = [round(point.x/grid, 3), round(-point.y/grid, 3)]
    return dict(grid={"meters":grid, "anchors":anchors}, view=bounds(frame,grid), parts=parts)


def render(services=False):
    if services:
        from services import CACHE
        archive = original("mg24.zip",MAP_2024,CACHE)
    else:
        archive = original("mg.zip",ARCHIVE)
    municipal = features(archive,"mun")
    states = features(archive,"ent")
    towns = json.loads((OUTPUT / ("municipal-services.json" if services else "towns.json")).read_text())
    check(set(towns)==set(states) and len(states)==32, "Claves de entidades")
    check({row["code"] for rows in towns.values() for row in rows}==set(municipal)
          and len(municipal)==(2478 if services else 2469), "Claves de municipios")
    groups = defaultdict(dict)
    for key, polygon in municipal.items():
        groups[key[:2]][key] = polygon
    return {code:map_sheet(code,items) for code,items in [("00",states),*sorted(groups.items())]}


if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--services",action="store_true")
    args=cli.parse_args()
    maps = render(args.services)
    # Metres per SVG unit and interior label points for nonconvex municipalities.
    grids = {code: sheet.pop("grid") for code, sheet in maps.items()}
    del grids["00"]
    save({"service-atlas": maps, "service-grid": grids} if args.services else {"urban-atlas": maps}, args.verify)
