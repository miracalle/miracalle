"""Compile only municipal totals from the 2020 urban environment questionnaire."""
import argparse
import csv
import io
import json
import re
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

from prepare import check, digest
from public_catalog import OUTPUT, slug

CACHE = OUTPUT.parents[1] / ".tmp/source/ceu"
REFS = json.loads((OUTPUT / "references.json").read_text())
SOURCES = {
    "eum.zip": ("urbanFile", "49f2dd9563d9dda71f884b57655ecd1b34607c51acca72f8647403810a84d2cd", 140_000_000),
    "iter.zip": ("townDirectory", "ff39bb1d1b6e6adcc6204622535d213d4cd04902bc6ab6e8345f244a6d5f85d6", 60_000_000),
    "descriptor.xlsx": ("urbanDictionary", "b497acecd542c50379fcb505b84e4bf016caae99fb440bbd8655384372e5a87e", 65_000),
}
FIELDS = ["BANQUETA_C", "ALUMPUB_C", "PASOPEAT_C", "RAMPAS_C", "CICLOVIA_C", "DRENAJEP_C",
          "ARBOLES_C", "RECUCALL_C"]
CODES = {k: i for i, k in enumerate("12389")}
SHORT = {"05": "Coahuila", "15": "Estado de México", "16": "Michoacán", "30": "Veracruz"}


def original(file, spec, cache=CACHE):
    key, expected, limit = spec
    path = cache / file
    error = f"Cambió la fuente original ({key}). Revisar la edición antes de publicar."
    if not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=cache) as tmp:
            subprocess.run(["curl", "-fsS", "--max-time", "650", "--max-filesize", str(limit),
                            REFS[key]["url"]], stdout=tmp, check=True)
            check(digest(Path(tmp.name)) == expected, error)
            with path.open("xb") as out:
                tmp.seek(0)
                for buf in iter(lambda: tmp.read(1024*1024), b""):
                    out.write(buf)
    check(digest(path) == expected, error)
    return path


def rows(archive, filename):
    with ZipFile(archive) as z, z.open(filename) as stream:
        yield from csv.reader(io.TextIOWrapper(stream, "utf-8-sig", newline=""), strict=True)


def directory(source):
    states, towns, places = {}, {}, {}
    check(next(source)[:6] == ["ENTIDAD", "NOM_ENT", "MUN", "NOM_MUN", "LOC", "NOM_LOC"], "Columnas ITER")
    for row in source:
        ent, state, mun, town, loc, place = row[:6]
        if ent == "00":
            continue
        if mun == "000":
            if loc == "0000":
                check(ent not in states and state, "Entidad duplicada o sin nombre")
                states[ent] = state
        elif loc == "0000":
            check(ent+mun not in towns and town, "Municipio duplicado o sin nombre")
            towns[ent+mun] = town
        elif loc not in ("9998", "9999"):
            check(ent+mun+loc not in places and place, "Localidad duplicada o sin nombre")
            places[ent+mun+loc] = place
    return states, towns, places


def empty():
    return [[0]*len(CODES) for _ in FIELDS]


def aggregate(source, towns, places):
    header = next(source)
    check(header[:4] == ["ID_MZA", "ENT", "MUN", "LOC"] and len(set(header)) == len(header),
          "Columnas de TI_MANZANA_EU")
    indices = [header.index(field) for field in FIELDS]
    seen, found = set(), defaultdict(set)
    totals = {k: empty() for k in towns}
    for row in source:
        check(len(row) == len(header), "Fila incompleta")
        block, ent, mun, loc = row[:4]
        check(re.fullmatch("[0-9]{18}", block) and block not in seen, "Clave de manzana inválida o duplicada")
        seen.add(block)
        key = ent+mun
        check(key in towns and key+loc in places, "Clave geográfica fuera del catálogo ITER")
        found[key].add(key+loc)
        counts = totals[key]
        for group, idx in zip(counts, indices):
            code = row[idx]
            check(code in CODES, "Clasificación desconocida")
            group[CODES[code]] += 1
    return totals, found


def combine(groups):
    result = empty()
    for counts in groups:
        for target, source in zip(result, counts):
            for i, value in enumerate(source):
                target[i] += value
    return result


def area(code, name, counts, places):
    blocks = sum(counts[0])
    check(all(sum(group) == blocks for group in counts), "No coinciden los denominadores")
    return dict(code=code, name=name, blocks=blocks, places=places, counts=counts)


def render():
    files = {name: original(name, spec) for name, spec in SOURCES.items()}
    states, towns, places = directory(rows(files["iter.zip"], "ITER_NALCSV20.csv"))
    check(sorted(states) == [f"{i:02}" for i in range(1, 33)] and len(towns) == 2469, "Cobertura ITER")
    totals, found = aggregate(rows(files["eum.zip"], "TI_MANZANA_EU_00.csv"), towns, places)
    check(set(towns)-set(found) == {"08051"}, "Verificar municipios sin datos")
    regions, municipal, aliases = [], {}, {}
    for ent in sorted(states):
        name = SHORT.get(ent, states[ent])
        local = []
        for key in sorted(k for k in towns if k.startswith(ent)):
            local.append(area(key, towns[key], totals[key], len(found[key])))
            names = {places[k] for k in found[key]} - {towns[key]}
            if names:
                aliases[key] = sorted(names)
        municipal[ent] = sorted(local, key=lambda m: (slug(m["name"]), m["code"]))
        regional = area(ent, name, combine(m["counts"] for m in local), sum(m["places"] for m in local))
        regions.append(dict(regional, slug=slug(name), official=states[ent], units=len(local),
                            covered=sum(bool(m["blocks"]) for m in local)))
    country = area("00", "México", combine(r["counts"] for r in regions), sum(r["places"] for r in regions))
    check((country["blocks"], country["places"]) == (1512867, 4908), "Revisar la cobertura nacional")
    check(country["counts"][0] == [551872, 510454, 420459, 7683, 22399], "Revisar banquetas")
    check(regions[8]["counts"][0] == [30292, 15521, 4880, 187, 192], "Revisar el archivo de CDMX")
    return {"environment": dict(country=country, regions=regions, fields=FIELDS,
                                codes=list(CODES), units=len(towns), covered=sum(r["covered"] for r in regions)),
            "towns": municipal, "town-index": [
                dict(code=m["code"], name=m["name"], aliases=aliases.get(m["code"], []))
                for group in municipal.values() for m in group]}


def save(data, verify):
    for key, content in data.items():
        path = OUTPUT / (key + ".json")
        value = json.dumps(content, ensure_ascii=False, separators=(",", ":")) + "\n"
        if verify:
            check(value == path.read_text(), f"Regenerar {key}")
        else:
            path.write_text(value)
        print(path.name, len(value.encode()), "bytes", "verificado" if verify else "generado")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify", action="store_true")
    save(render(), cli.parse_args().verify)
