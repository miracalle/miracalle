"""Contratos de Toluca y Metepec en Compras MX, con proveedor y RFC, cruzados con la lista 69-B del SAT.

  python3 apps/ingest/contracts.py --fetch   descarga los archivos oficiales a .tmp/contracts
  python3 apps/ingest/contracts.py           genera packages/data/<municipio>/contracts.json

Compras MX publica sobre todo lo contratado con recursos federales. Lo pagado con aportaciones está en transfers.py. IPOMEX, donde está lo municipal,
exige reCAPTCHA en cada consulta y no se automatiza.
"""
import csv
import json
import re
import subprocess
import sys
import time
import urllib.request
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / ".tmp/contracts"
DATA = ROOT / "packages/data"
PORTAL = "https://comprasmx.buengobierno.gob.mx/datos-abiertos"
SAT = "http://omawww.sat.gob.mx/cifras_sat/Documents/Listado_Completo_69-B.csv"
FILES = {2024: "CompraNet 2024", 2025: "Compras MX 2025", 2026: "Compras MX 2026"}
# La clave del INEGI distingue a Metepec, Estado de México, del de Hidalgo.
TOWNS = {
    "toluca": {"name": "Toluca", "code": "15106", "tax": ("MTO2001014Y6", "MTO2001014T6"),
               "buyers": {"TOLUCA": "ayuntamiento", "AGUA Y SANEAMIENTO DE TOLUCA": "agua"},
               "called": {"ayuntamiento": "el Ayuntamiento de Toluca", "agua": "Agua y Saneamiento de Toluca"}},
    "metepec": {"name": "Metepec", "code": "15054", "tax": ("MME850101CZ7",),
                "buyers": {"METEPEC": "ayuntamiento", "ORGANISMO PÚBLICO DESCENTRALIZADO, PARA LA PRESTACIÓN DE LOS SERVICIOS DE AGUA POTABLE, "
                           "ALCANTARILLADO Y SANEAMIENTO DEL MUNICIPIO DE METEPEC": "agua"},
                "called": {"ayuntamiento": "el Ayuntamiento de Metepec", "agua": "el organismo de agua de Metepec"}},
}
DATES = {"published": "Fecha de publicación", "start": "Fecha de inicio del contrato", "end": "Fecha de fin del contrato",
         "signed": "Fecha de firma del contrato", "extended": "Fecha fin último conv", "amended": "Fecha firma último conv"}
csv.field_size_limit(10**9)


def browser(*args, timeout=60):
    return subprocess.run(["agent-browser", "--session", "scout-contracts", *args],
                          capture_output=True, text=True, timeout=timeout, check=True).stdout


def fetch():
    RAW.mkdir(parents=True, exist_ok=True)
    try:
        browser("open", PORTAL)
        for year, name in FILES.items():
            ref = None
            for _ in range(20):
                found = re.search(rf'link "Contratos de la Plataforma Integral {name}".*?ref=(e\d+)', browser("snapshot", "-i"))
                if found:
                    ref = found[1]
                    break
                time.sleep(2)
            if not ref:
                raise SystemExit(f"El portal ya no muestra el archivo {name}")
            browser("download", f"@{ref}", str(RAW / f"{year}.csv"), timeout=600)
    finally:
        subprocess.run(["agent-browser", "--session", "scout-contracts", "close"], capture_output=True)
    urllib.request.urlretrieve(SAT, RAW / "69b.csv")


def registered(rfc):
    """La fecha en el RFC de una persona moral es la de su constitución."""
    m = re.fullmatch(r"[A-ZÑ&]{3}(\d\d)(\d\d)(\d\d)[A-Z0-9]{3}", rfc)
    if not m:
        return None
    yy, mm, dd = map(int, m.groups())
    try:
        return date(2000 + yy if yy <= date.today().year % 100 else 1900 + yy, mm, dd).isoformat()
    except ValueError:
        return None


def day(value):
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(value[:10], fmt).date().isoformat()
        except ValueError:
            pass
    return None


def read(path):
    """Repite nombres de columna: vale la primera aparición."""
    with open(path, encoding="cp1252", errors="replace", newline="") as f:
        rows = csv.reader(f)
        head = next(rows)
        first = {k: i for i, k in reversed(list(enumerate(head)))}
        need = {"Institución", "rfc", "Proveedor o contratista", "Importe DRC", "Código del contrato"}
        if need - first.keys():
            raise ValueError(f"{path.name}: cambió el formato, faltan {sorted(need - first.keys())}")
        for row in rows:
            if len(row) == len(head):
                yield {k: row[i].strip() for k, i in first.items()}


def blacklist(path):
    with open(path, encoding="latin1", newline="") as f:
        rows = list(csv.reader(f))
    start = next(i for i, r in enumerate(rows) if "RFC" in r)
    rfc, status = rows[start].index("RFC"), rows[start].index("Situación del contribuyente")
    return {r[rfc].strip(): r[status].strip() for r in rows[start + 1:] if len(r) > status}


def build(rows, listed, town):
    contracts, elsewhere = [], {}
    for r in rows:
        buyer = TOWNS[town]["buyers"].get(r["Institución"].upper()) if r["Clave de la UC"][1:6] == TOWNS[town]["code"] else None
        if not buyer:
            if r["rfc"]:
                seen = elsewhere.setdefault(r["rfc"], {})
                seen[r["Institución"]] = seen.get(r["Institución"], 0) + 1
            continue
        contracts.append({
            "id": r["Código del contrato"], "number": r["Núm. del contrato"], "buyer": buyer,
            "title": r["Título del contrato"], "procedure": r["Tipo Procedimiento"], "award": day(r["Fecha de fallo"]),
            "amount": float(r["Importe DRC"]), "currency": r["Moneda"], "status": r["Estatus Contrato"] or r["Estatus DRC"],
            **{k: day(r[name]) for k, name in DATES.items()}, "size": r["Estratificación"],
            "rfc": r["rfc"], "supplier": r["Proveedor o contratista"], "url": r["Dirección del anuncio"]})
    foreign = [c["number"] for c in contracts if c["currency"] != "MXN"]
    if foreign:
        raise ValueError(f"Contratos en otra moneda, no se pueden sumar: {foreign}")
    contracts.sort(key=lambda c: (c["award"] or "", c["id"]))
    suppliers = {}
    for c in contracts:
        s = suppliers.setdefault(c["rfc"], {"name": c["supplier"], "registered": registered(c["rfc"]),
                                            "sat69b": listed.get(c["rfc"]), "others": elsewhere.get(c["rfc"], {})})
        s["total"] = round(s.get("total", 0) + c["amount"], 2)
        s["contracts"] = s.get("contracts", 0) + 1
    return {"schema": f"{town}-contracts.v1", "source": PORTAL, "years": sorted(FILES), "contracts": contracts, "suppliers": suppliers}


if __name__ == "__main__":
    if "--fetch" in sys.argv:
        fetch()
    rows = [r for y in FILES for r in read(RAW / f"{y}.csv")]
    listed = blacklist(RAW / "69b.csv")
    found = {town: build(rows, listed, town) for town in TOWNS}
    if not found["toluca"]["contracts"]:
        raise SystemExit("Sin contratos de Toluca: revisar el formato antes de publicar")
    for town, data in found.items():
        out = DATA / town / "contracts.json"
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(TOWNS[town]["name"] + ":", len(data["contracts"]), "contratos,", len(data["suppliers"]), "proveedores,",
              sum(1 for s in data["suppliers"].values() if s["sat69b"]), "en la lista 69-B")
