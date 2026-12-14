# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely==2.1.2"]
# ///
"""Aggregate the verified Locatel file by topic, district and grid. No row-level exports."""
import csv
import json
import math
import re
import subprocess
import tempfile
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import shapely

from atlas import OUTPUT, projection
from prepare import DATA, SOURCES, TOPICS, check, digest

URL, CHECKSUM = SOURCES["locatel"]["archivos"]["locatel.csv"]
LIMIT = 10


def render(path):
    check(digest(path) == CHECKSUM, "El CSV no coincide con el corte histórico")
    names = json.loads((DATA / "alcaldias.json").read_text())
    lookup = {unicodedata.normalize("NFD", label.upper()).encode("ascii", "ignore").decode(): code
              for code, label in names.items()}
    history = json.loads((OUTPUT / "history.json").read_text())
    with (DATA / "seed/locatel_colonia.csv").open(encoding="utf-8-sig", newline="") as stream:
        approved = {(r["cvegeo"],r["colonia_datos"]) for r in csv.DictReader(stream)}
    shapes, keys, simplified, project, *_ = projection("districts")
    total, no_district, invalid, mismatch, sparse = (Counter() for _ in range(5))
    expected = Counter()
    groups, labels = defaultdict(Counter), defaultdict(Counter)
    batch = defaultdict(list)

    def flush():
        for code, points in batch.items():
            xs, ys, topics, hoods = zip(*points)
            inside = shapely.intersects_xy(shapes[code], xs, ys)
            for x, y, topic, label, valid in zip(xs,ys,topics,hoods,inside):
                if not valid:
                    mismatch[topic] += 1
                    continue
                key = (code,round(x*100),round(y*100))
                groups[key][topic] += 1
                if (code,label) in approved:
                    labels[key][label] += 1
        batch.clear()

    with path.open(encoding="utf-8-sig",newline="") as stream:
        reader = csv.reader(stream,strict=True)
        headers = next(reader)
        columns = [headers.index(k) for k in ("tema_solicitud","alcaldia","colonia_datos","longitud","latitud")]
        for line,row in enumerate(reader,1):
            if line % 100000 == 0:
                flush()
            subject, district, label, raw_x, raw_y = (row[i].strip() for i in columns)
            if subject not in TOPICS:
                continue
            topic = TOPICS[subject]
            total[topic] += 1
            if district in ("","NA"):
                no_district[topic] += 1
                continue
            code = lookup[district]
            expected[code,topic] += 1
            try:
                x, y = float(raw_x), float(raw_y)
            except ValueError:
                invalid[topic] += 1
                continue
            if not math.isfinite(x+y) or x==0 or y==0 or abs(x)>180 or abs(y)>90:
                invalid[topic] += 1
                continue
            batch[code].append((x,y,topic,label))
    flush()
    check(sum(total.values())==675613, "Selección histórica")
    check(expected=={(r["district"],r["topic"]):r["count"] for r in history["boroughs"]}, "Totales por alcaldía")
    base = dict(zip(keys,simplified))
    cells, shown = [], Counter()
    for key, topics in sorted(groups.items()):
        code, ix, iy = key
        counts = {}
        for topic, n in topics.items():
            if n<LIMIT:
                sparse[topic]+=n
            else:
                counts[topic]=n
                shown[topic]+=n
        if not counts:
            continue
        lon, lat = ix/100, iy/100
        rect = shapely.box(lon-.005,lat-.005,lon+.005,lat+.005)
        check(shapely.intersection(rect,base[code]).area>0,"Celda sin superficie visible")
        name,n = labels[key].most_common(1)[0] if labels[key] else ("",0)
        label = re.sub(r"\b[IiVvXx]+\b",lambda m:m[0].upper(),name.title()) if n>=LIMIT else ""
        x, y = project(lon,lat,1)
        cells.append(dict(code=code,lon=lon,lat=lat,x=x,y=y,name=label,counts=counts))
    summary = {}
    for topic,n in total.items():
        check(n==no_district[topic]+invalid[topic]+mismatch[topic]+sparse[topic]+shown[topic],"Cobertura "+topic)
        summary[topic]=dict(total=n,unassigned=no_district[topic],invalid=invalid[topic],
                            mismatch=mismatch[topic],sparse=sparse[topic],shown=shown[topic])
    frames = {}
    for code,geom in base.items():
        left,bottom,right,top = geom.bounds
        x,y = project(left,top)
        x2,y2 = project(right,bottom)
        frames[code] = f"{x-13} {y-13} {x2-x+26} {y2-y+26}"
    x,y = project(-99.1,19.4,4)
    x1,y1 = project(-99.09,19.39,4)
    return dict(summary=summary,cells=cells,frames=frames,width=round(x1-x,2),height=round(y1-y,2))


def from_archive():
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)/"locatel.csv"
        subprocess.run(["curl","-fsS","--max-time","240","--max-filesize","247145561",
                        "--remove-on-error",URL,"-o",path],check=True)
        return render(path)


if __name__=="__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv",type=Path)
    parser.add_argument("--verify",action="store_true")
    args=parser.parse_args()
    data=render(args.csv) if args.csv else from_archive()
    target=OUTPUT / "grid.json"
    if args.verify:
        check(data==json.loads(target.read_text()),"La cuadrícula publicada no coincide")
    else:
        target.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
    print(len(data["cells"]),"celdas",sum(s["shown"] for s in data["summary"].values()),"solicitudes")
