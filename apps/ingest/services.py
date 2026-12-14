"""Reconcile INEGI municipal lamp inventories and public-service requests in 2024."""
import argparse
import csv
import io
import json
import re
from collections import defaultdict
from zipfile import ZipFile

from urban import OUTPUT, check, original, save

CACHE = OUTPUT.parents[1] / ".tmp/source/cng"
SOURCES = {
    "servicios.zip": ("lightingFile", "60b8340dbf881176b84a36bbba54d5c8e1453a27d4459476deebb18818a70c84"),
    "aplicabilidad.zip": ("lightingScope", "252f71b0ebf714d64cfe6fdd99a28fa7b729763d00103235cf89d30a0afb7f01"),
    "tramites.zip": ("requestsFile", "80b0b9053a80ceb0371dc608f29f0f54e023d9e5dd34a291788848fa4f40f4c3"),
    "aplica-tramites.zip": ("requestsScope", "a176d44c37298041528219fb53a644305afeb7c8fcf97ad98e776d331e23f149"),
}
STOCK = ("serfuntt", "serfun1", "serfun2", "serfun3", "serfunne")
STATUS = ("esturett", "esture1", "esture2", "esture3", "esture4", "esture5", "esturene")
# The original results report (8/26), figure 15, publishes totals for these three categories.
ORDERS = {
    "25": ("Alumbrado público (solicitud de instalación, reparación y/o mantenimiento de lámparas)", 1_559_337),
    "5": ("Reparación de fugas de agua", 865_865),
    "4": ("Servicio de agua potable en pipas", 1_761_425),
}


def table(archive, name, folder="conjunto_de_datos"):
    with archive.open(f"{folder}/{name}_cngmd2025.csv") as stream:
        yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig", newline=""), strict=True)


def keyed(data, keys=None):
    result = {}
    for row in data:
        code = row["cvegeo"]
        check(re.fullmatch("[0-9]{5}", code) and row["cve_ent"]+row["cve_mun"] == code, "Clave CNGMD")
        check(code not in result, f"Clave repetida {code}")
        result[code] = row
    if keys is not None:
        check(result.keys() == keys, "Cobertura municipal inconsistente")
    return result


def count(value):
    if value in ("NSS", "ND", "NA", ""):
        return None
    check(re.fullmatch("[0-9]{1,15}", value), "Campo reservado o no reconocido")
    return int(value)


def report(row, section, fields):
    status = row["rnsnni1"]
    check(status in {"1": {"0", "1", "2", "9"}, "2": {"97"}, "98": {"98"}}[section],
          "No coincide la aplicabilidad de la sección")
    raw = row[fields[0]]
    values = [count(row[k]) for k in fields]
    if values[0] is None:
        check(raw == {"0":"NA", "1":"NSS", "2":"NA", "9":"NSS", "97":"NSS", "98":"ND"}[status],
              "Revisar código de ausencia")
        check(not any(v for v in values[1:]), "Subtotal positivo sin total")
    else:
        check(status == "1" and values[0] == sum(x for x in values[1:] if x is not None),
              "El desglose no suma el total")
    return {"status": int(status), "counts": values}


def complete(stock):
    total, working, out = stock["counts"][:3]
    return total is not None and total > 0 and working is not None and out is not None and working+out == total


def render():
    paths = [original(name, (*source, 7_000_000), CACHE) for name,source in SOURCES.items()]
    with (ZipFile(paths[0]) as inventory, ZipFile(paths[1]) as lights_scope,
          ZipFile(paths[2]) as orders, ZipFile(paths[3]) as orders_scope):
        places = keyed(table(inventory, "cve_mun", "catalogos"))
        check(len(places) == 2478, "Verificar corte geográfico del CNGMD")
        for archive in (lights_scope, orders, orders_scope):
            check(keyed(table(archive, "cve_mun", "catalogos")) == places, "Catálogos distintos")
        names = {r["traservi_k"]: r["descrip"] for r in table(orders, "traservi_k", "catalogos")}
        check(all(names[k] == title for k, (title, _) in ORDERS.items()), "Revisar catálogo de trámites")
        for archive, dataset, fields in [(inventory, "m2s7p1", STOCK), (orders, "m2s2p1", STATUS)]:
            schema = [r["COLUMNA"] for r in table(archive, "diccionario_de_datos_"+dataset, "diccionario_de_datos")]
            check([k for k in schema if k in fields] == list(fields), "Diccionario de datos distinto")
        keys = places.keys()
        lamp = keyed(table(inventory, "m2s7p1"), keys)
        scope = keyed(table(lights_scope, "m2s7pap1"), keys)
        offered = keyed(table(orders_scope, "m2s2pap1"), keys)
        grouped = defaultdict(list)
        for row in table(orders, "m2s2p1"):
            kind = row["traservi_k"]
            if kind in ORDERS:
                grouped[kind].append(row)
        records = [keyed(grouped[k], keys) for k in ORDERS]

    states = defaultdict(list)
    for code,place in sorted(places.items()):
        stock = report(lamp[code], scope[code]["rnsnni1"], STOCK)
        requests = [report(data[code], offered[code]["rensnn1"], STATUS) for data in records]
        states[code[:2]].append(dict(code=code, name=place["nom_mun"], lights=stock, requests=requests))
    all_rows = [r for rows in states.values() for r in rows]
    check(set(states) == {f"{n:02d}" for n in range(1,33)}, "Cobertura estatal")
    inventories = [r["lights"] for r in all_rows if complete(r["lights"])]
    check(len(inventories) == 2209 and [sum(s["counts"][i] for s in inventories) for i in range(3)] ==
          [9_576_339, 8_891_089, 685_250], "Verificar inventarios completos")
    for i, (title, total) in enumerate(ORDERS.values()):
        values = [r["requests"][i]["counts"][0] for r in all_rows]
        known = [n for n in values if n is not None]
        check(sum(known) == total, f"Verificar la gráfica 15, {title}")
        print(title, len(known), "totales", sum(known), "solicitudes")
    return states


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify", action="store_true")
    data = render()
    previous = {r["code"]: r["name"] for r in json.loads((OUTPUT/"town-index.json").read_text())}
    names = {r["code"]: r["name"] for group in data.values() for r in group}
    check(previous.keys() <= names.keys(), "Revisar bajas de claves municipales")
    changes = {code: name for code,name in names.items() if previous.get(code) != name}
    save({"municipal-services": data, "service-names": changes}, cli.parse_args().verify)
