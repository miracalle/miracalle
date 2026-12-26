"""Alertas sobre los contratos de Toluca y Metepec. Son preguntas por revisar, no acusaciones.

  python3 apps/ingest/auditor.py [ref]   muestra las alertas; con ref, solo las que no existían en ese commit

El repositorio es público: las alertas se imprimen y no se guardan. Para publicar una, una persona
agrega su id a packages/data/<municipio>/approved.json.
"""
import hashlib
import json
import subprocess
import sys
from datetime import date

from contracts import ROOT, TOWNS

BOOKS = [(town, f"packages/data/{town}/{book}.json") for town in TOWNS for book in ("contracts", "transfers")]


def pesos(n):
    return f"${n:,.2f}"


def alert(rule, question, caveat, contracts):
    key = rule + "".join(sorted(c["id"] for c in contracts))
    return {"id": f"{rule}-{hashlib.sha256(key.encode()).hexdigest()[:10]}", "rule": rule, "question": question,
            "caveat": caveat, "contracts": sorted(contracts, key=lambda c: c["id"])}


def similar(rows):
    """Montos a menos de 0.1 % del menor, del mismo comprador y con fallos a siete días o menos del suyo."""
    rows = sorted((c for c in rows if c["award"] and c["amount"] >= 1e6), key=lambda c: c["amount"])
    while rows:
        first = rows[0]
        when = date.fromisoformat(first["award"])
        group = [c for c in rows if c["buyer"] == first["buyer"] and c["amount"] <= first["amount"] * 1.001
                 and abs((date.fromisoformat(c["award"]) - when).days) <= 7]
        rows = [c for c in rows if c not in group]
        if len(group) > 1:
            yield group


def audit(data, town):
    rows, out = data["contracts"], []
    for g in similar(rows):
        out.append(alert("precios", f"¿Por qué {len(g)} contratos distintos se adjudicaron con montos casi iguales?",
                         "Obras parecidas con el mismo presupuesto base pueden costar casi lo mismo.", g))
    titles, suppliers, closing = {}, {}, {}
    for c in rows:
        titles.setdefault(" ".join(c["title"].upper().split()), []).append(c)
        if c["supplier"] != "Persona física":
            suppliers.setdefault(c["rfc"] or c["supplier"], []).append(c)
        if c["award"] and c["award"][5:] >= "12-15":
            closing.setdefault((c["buyer"], c["award"][:4]), []).append(c)
    for title, g in titles.items():
        if len(g) > 1:
            out.append(alert("repetida", f"¿Qué se hizo en cada contrato de «{title}»?",
                             "Pueden ser etapas distintas o trabajos en sitios diferentes con el mismo título.", g))
    total = sum(c["amount"] for c in rows)
    for rfc, g in suppliers.items():
        # El reporte a Hacienda no trae RFC: sin él no hay lista 69-B ni fecha de constitución.
        s = data.get("suppliers", {}).get(rfc, {"name": rfc, "sat69b": None, "registered": None})
        amount = sum(c["amount"] for c in g)
        if s["sat69b"]:
            out.append(alert("69b", f"¿Qué revisó el comprador sobre {s['name']}, que aparece como «{s['sat69b']}» en la lista 69-B del SAT?",
                             "«Presunto» no es una resolución definitiva y «Desvirtuado» o «Sentencia Favorable» descartan el señalamiento.", g))
        if len(g) >= 3 or (len(g) > 1 and amount >= total * .1):
            out.append(alert("concentracion", f"¿Cómo obtuvo {s['name']} {len(g)} contratos por {pesos(amount)}?",
                             "Ganar varios procedimientos es legal. Faltan los contratos pagados con recursos municipales.", g))
        young = [c for c in g if s["registered"] and c["award"] and c["amount"] >= 5e6
                 and 0 <= (date.fromisoformat(c["award"]) - date.fromisoformat(s["registered"])).days < 3 * 365]
        if young:
            out.append(alert("reciente", f"¿Qué experiencia acreditó {s['name']}, constituida el {s['registered']}?",
                             "La fecha se deduce del RFC. Sus socios o su personal pueden tener experiencia previa.", young))
    for (buyer, year), g in closing.items():
        if len(g) >= 5:
            out.append(alert("cierre", f"¿Por qué {TOWNS[town]['called'][buyer]} adjudicó {len(g)} contratos en la segunda mitad de diciembre de {year}?",
                             "Los recursos federales suelen tener que comprometerse antes del 31 de diciembre.", g))
    for c in rows:
        if c["procedure"].upper().startswith("ADJUDICACIÓN DIRECTA") and c["amount"] >= 1e6:
            out.append(alert("directa", f"¿Qué justificó la adjudicación directa de «{c['title']}» por {pesos(c['amount'])}?",
                             f"El portal registra el motivo como «{c['procedure']}», un supuesto que la ley permite.", [c]))
    return out


if __name__ == "__main__":
    git = lambda *args, **options: subprocess.run(["git", *args], cwd=ROOT, capture_output=True, **options)
    if len(sys.argv) > 1:
        git("rev-parse", "--verify", sys.argv[1] + "^{commit}", check=True)
    found = []
    for town, path in BOOKS:
        alerts = audit(json.loads((ROOT / path).read_text(encoding="utf-8")), town)
        old = git("show", f"{sys.argv[1]}:{path}").stdout if len(sys.argv) > 1 else b""
        known = {a["id"] for a in audit(json.loads(old), town)} if old else set()
        found += [a for a in alerts if a["id"] not in known]
    print(len(found), "alertas")
    for a in found:
        print(f"\n[{a['id']}] {a['question']}\n  Salvedad: {a['caveat']}")
        for c in a["contracts"]:
            print(f"  - {c['award']} · {pesos(c['amount'])} · {c['supplier']} · {c['title']}\n    {c['url']}")
