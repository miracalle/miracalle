"""Reproduce the pinned, aggregate-only snapshot in a new directory."""
import argparse
import csv
import hashlib
import json
import unicodedata
from collections import Counter
from datetime import date, timedelta
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

DATA = Path(__file__).resolve().parents[2] / "packages/data"
SOURCES = json.loads((DATA / "sources.json").read_text(encoding="utf-8"))
TOPICS = {
    "ALUMBRADO": "alumbrado", "BACHEO": "bacheo", "FALTA DE AGUA": "falta_agua",
    "FUGA DE AGUA": "fuga_agua", "RECOLECCIÓN BASURA": "recoleccion",
    "DESAZOLVE": "desazolve", "MANTENIMIENTO DE COLADERA / ALCANTARILLA": "coladeras",
    "MANTENIMIENTO VÍA PÚBLICA": "via_publica",
}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def write_csv(out, filename, header, rows):
    with (out / filename).open("x", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(header.split())
        writer.writerows(rows)


def locatel(raw, out):
    names = json.loads((DATA / "alcaldias.json").read_text(encoding="utf-8"))
    lookup = {unicodedata.normalize("NFD", name.upper()).encode("ascii", "ignore").decode(): code
              for code, name in names.items()}
    check(len(lookup) == 16, "Catálogo de alcaldías ambiguo")
    seen, days = set(), set()
    monthly, with_area, local = Counter(), Counter(), Counter()
    unknown, rows = 0, 0
    with (raw / "locatel.csv").open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        headers = next(reader)
        columns = [headers.index(k) for k in ("id_folio", "fecha_solicitud", "tema_solicitud",
                                              "alcaldia", "colonia_datos")]
        for row in reader:
            rows += 1
            check(len(row) == len(headers), f"Número de columnas inesperado en {rows}")
            key, day, subject, district, area = (row[j].strip() for j in columns)
            check(key not in ("", "NA") and key not in seen, f"Folio duplicado o ausente en {rows}")
            seen.add(key)
            days.add(date.fromisoformat(day))
            missing = district in ("", "NA")
            unknown += missing
            if subject not in TOPICS:
                continue
            code = "" if missing else lookup[district]
            topic = TOPICS[subject]
            group = (day[:7], code, topic)
            monthly[group] += 1
            if code and area not in ("", "NA"):
                with_area[group] += 1
                local[(day[:4], code, area, topic)] += 1
    first, last = min(days), max(days)
    check([first.isoformat(), last.isoformat()] == SOURCES["locatel"]["cobertura_archivo"], "Fechas")
    gaps = [(first + timedelta(days=i)).isoformat() for i in range((last - first).days + 1)
            if first + timedelta(days=i) not in days]
    visible = [(year, code, area, topic, n) for (year, code, area, topic), n in sorted(local.items())
               if n >= 10]
    check(all(row[2][0] not in "=+-@" and row[2].isprintable() for row in visible),
          "Revisar el nombre de colonia antes de exportar")
    write_csv(out, "locatel_mes.csv", "mes cvegeo tema solicitudes con_colonia",
              ((*k, v, with_area[k]) for k, v in sorted(monthly.items())))
    write_csv(out, "locatel_colonia.csv", "anio cvegeo colonia_datos tema solicitudes", visible)
    return {"folios": rows, "sin_alcaldia_archivo": unknown, "dias_sin_filas": gaps,
            "seleccion": sum(monthly.values()),
            "sin_alcaldia_seleccion": sum(n for (_, code, _), n in monthly.items() if not code),
            "con_colonia": sum(with_area.values()), "incluidas_colonia": sum(r[-1] for r in visible),
            "grupos_colonia_omitidos": len(local) - len(visible)}


def table95(path, title_row=2):
    # Read only the known, hash-checked worksheet. There is no interpolation or formula evaluation.
    with ZipFile(path) as archive:
        name, = [name for name in archive.namelist() if name.startswith("9.Bas_problematicas_")]
        workbook = archive.read(name)
    with ZipFile(BytesIO(workbook)) as book:
        strings = ["".join(t.text or "" for t in si.iterfind(".//{*}t"))
                   for si in ElementTree.fromstring(book.read("xl/sharedStrings.xml"))]
        sheet = ElementTree.fromstring(book.read("xl/worksheets/sheet6.xml"))
        rows = {}
        for row in sheet.findall(".//{*}row"):
            cells = {}
            for cell in row.findall("{*}c"):
                value = cell.findtext("{*}v")
                if value:
                    col = cell.get("r").rstrip("0123456789")
                    cells[col] = strings[int(value)] if cell.get("t") == "s" else value
            rows[int(row.get("r"))] = cells
        check("Cuadro 9.5" in rows[title_row].values(), "Cuadro de ENSU inesperado")
        return rows


def survey_values(files, period):
    legacy = period < "2026-06"
    month = {"03": "Marzo", "06": "Junio", "09": "Septiembre", "12": "Diciembre"}[period[5:]]
    est, ci, cv = (table95(path, 3 if legacy else 2) for path in files)
    marker = 5 if legacy else 4
    check(est[marker]["A"] == ci[marker+1]["A"] == cv[marker+1]["A"] == month+" "+period[:4], "Fechas ENSU")
    count, relative, lower, upper, coef = ("D","F","H","I","E") if legacy else ("C","E","F","G","D")
    total, first, last = (10,27,1197) if legacy else (7,23,1162)
    check(est[total]["A"] == "Estados Unidos Mexicanos", "Falta el total de áreas urbanas")
    results, sources = {}, {}
    state = ""
    for i in range(total, last+1):
        r, limits, variation = est[i], ci[i + 2], cv[i + 1]
        if not r:
            check(not limits and not variation, f"Fila vacía ENSU {i}")
            continue
        name = r["A"].strip()
        check(name == limits["A"].strip() == variation["A"].strip(), f"Alineación ENSU {i}")
        if count not in r:
            if not name.startswith("Región "):
                state = name
            continue
        if "B" in r:
            population = int(r["B"])
            area = {"Los Cabos2": "Los Cabos", "La Laguna3": "La Laguna",
                    "Zacatecas4": "Zacatecas"}.get(name, name)
            region = "Coahuila de Zaragoza / Durango" if area == "La Laguna" else state
            continue
        if name.startswith("Delincuencia (") or (i < first and name in {
            "Falta de tratamiento de aguas residuales", "Mercados y centrales de abasto en mal estado",
            "Problemas de salud derivados del manejo inadecuado de rastros", "Otro",
        }):
            continue
        maximum = limits[upper]
        if maximum.endswith("*"):
            check((period,area,name,maximum) == ("2026-03","Ciudad Obregón","Baches en calles y avenidas","100.0*"),
                  f"Revisar marca de intervalo asimétrico en {i}")
            maximum = maximum[:-1]
        pct, low, high, coeff = map(float, (r[relative], limits[lower], maximum, variation[coef]))
        check(0 <= low <= pct <= high <= 100 and 0 <= coeff < 100, f"Intervalo ENSU {i}")
        check(abs(pct - 100 * int(r[count]) / population) < 1e-7, f"Porcentaje ENSU {i}")
        key = (region, area, name)
        if key in results:
            check(area == "La Laguna" and sources[key] == (r, limits, variation), "Área duplicada")
            continue
        sources[key] = (r, limits, variation)
        quality = "baja" if coeff >= 30 else "moderada" if coeff >= 15 else "alta"
        results[key] = (f"{pct:.2f}", f"{low:.2f}", f"{high:.2f}", f"{coeff:.3f}", quality, i)
    check(len(results) == 920 and len({k[2] for k in results}) == 10, "Cobertura ENSU")
    return results


def ensu(raw, out):
    data = survey_values((raw / f for f in ("ensu.zip", "ci.zip", "cv.zip")), SOURCES["ensu"]["periodo"])
    results = {k: v for k, v in data.items() if k[0]}
    check(len(results) == 910, "Cobertura local ENSU")
    write_csv(out, "ensu.csv", "mes entidad area problema porcentaje ic90_inf ic90_sup cv_pct precision fila",
              ((SOURCES["ensu"]["periodo"], *k, *values) for k, values in sorted(results.items())))
    return {"areas": len({k[:2] for k in results}), "indicadores": len(results),
            "precision": dict(Counter(v[-2] for v in results.values()))}


def prepare(raw, out):
    for source in ("locatel", "ensu"):
        for name, (_, expected) in SOURCES[source]["archivos"].items():
            check(digest(raw / name) == expected, f"Versión distinta de {name}. Revisar antes de procesar.")
    out.mkdir(parents=True, exist_ok=False)
    meta = {"revision": SOURCES["revision"], "locatel": locatel(raw, out), "ensu": ensu(raw, out)}
    meta["sha256"] = {p.name: digest(p) for p in sorted(out.glob("*.csv"))}
    (out / "control.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", type=Path, help="Directorio privado con los cuatro archivos originales")
    parser.add_argument("out", type=Path, help="Directorio nuevo para cotejar el corte, nunca los originales")
    args = parser.parse_args()
    prepare(args.raw, args.out)
