"""Align quarterly INEGI table 9.5 with its confidence limits and the current area catalog."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from prepare import DATA, SOURCES, check, digest, survey_values

CONTRACTS = DATA.parent / "contracts"
OUTPUT = CONTRACTS / "surveys.json"
KINDS = ("estimacion", "intervalos", "coeficiente")
FILES = json.loads((DATA / "ensu-series.json").read_text())
CURRENT = SOURCES["ensu"]["periodo"]
FILES[CURRENT] = {k: SOURCES["ensu"]["archivos"][f] for k, f in zip(KINDS, ("ensu.zip", "ci.zip", "cv.zip"))}


def sources(folder, period, download):
    for kind in KINDS:
        url, sha = FILES[period][kind]
        check(url.startswith("https://www.inegi.org.mx/contenidos/programas/ensu/tabulados/"), "Origen no reconocido")
        path = folder / f"{period}-{kind}.zip"
        if download:
            subprocess.run(["curl", "-fsS", "--max-time", "65", "--max-filesize", "8000000",
                            "--remove-on-error", url, "-o", path], check=True)
        check(digest(path) == sha, f"Revisar nueva versión de {path.name}")
        yield path


def render(folder, download=False):
    catalog = json.loads((CONTRACTS / "catalog.json").read_text())
    topics = catalog["topics"]
    keys = {("México" if a["state"] == "Estado de México" else a["state"], a["label"]): a["id"]
            for a in catalog["areas"]}
    keys[("", "Estados Unidos Mexicanos")] = "total"
    check(len(keys) == 92 and len(topics) == 10, "Catálogo de áreas y temas")
    result = {}
    for period in sorted(FILES):
        table = survey_values(sources(folder, period, download), period)
        check(set(table) == {(*key, topic) for key in keys for topic in topics},
              f"Revisar áreas y temas de {period}")
        result[period] = {}
        for key, code in keys.items():
            metrics = []
            for topic in topics:
                pct, low, high, _, quality, _ = table[(*key, topic)]
                metrics.append([float(pct), float(low), float(high), ("alta", "moderada", "baja").index(quality)])
            result[period][code] = metrics
    for area in catalog["areas"]:
        latest = [[m["value"], m["low"], m["high"], ("alta", "moderada", "baja").index(m["precision"])]
                  for m in area["metrics"]]
        check(result[CURRENT].pop(area["id"]) == latest, "Cambió el corte actual de "+area["name"])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        rows = render(args.input or Path(tmp), download=args.input is None)
    if args.verify:
        check(rows == json.loads(OUTPUT.read_text()), "La serie no coincide con las fuentes")
    else:
        OUTPUT.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":"))+"\n")
    print(len(rows), "trimestres con 91 áreas y el total urbano del INEGI por tema")
