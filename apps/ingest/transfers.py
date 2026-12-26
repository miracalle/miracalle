"""Contratos de Toluca y Metepec pagados con recursos federales transferidos, según el reporte trimestral a Hacienda.

  python3 apps/ingest/transfers.py           descarga los archivos si cambiaron y genera packages/data/<municipio>/transfers.json
  python3 apps/ingest/transfers.py --local   usa los que ya están en .tmp/transfers

La ley de adquisiciones no rige las aportaciones (Ramo 33), así que estos contratos casi nunca llegan a Compras MX.
Los importes incluyen IVA. El reporte no trae RFC del proveedor: quien no parece empresa se guarda como persona física.
"""
import csv
import io
import json
import re
import subprocess
import sys
import zipfile

from contracts import DATA, ROOT, TOWNS, day

SITE = "https://www.transparenciapresupuestaria.gob.mx"
CATALOG = SITE + "/work/models/PTP/NPTP/PTP_Datos_Abiertos/data/gasto_federalizado/gasto_federalizado.json"
RAW = ROOT / ".tmp/transfers"
SINCE = 2023
COMPANY = re.compile(r"\bS\W*A\W*(P\W*I\W*)?(DE\W*C\W*V|S\b|B\b|$)|\b[SC]\W*A\W*DE\W*C|\bS\W*(DE\W*)?R\W*L|\bS\W*C\W*(DE\b|$)|\bA\W*C\W*$|\bCFE\b|COMISI[ÓO]N|INSTITUTO|UNIVERSIDAD", re.I)
PERSON = "Persona física"


def latest(catalog):
    """El archivo anual de cada ejercicio o, si aún no existe, su último trimestre."""
    found = {}
    for link in re.findall(r"/work/[^\"\s]*/ef20\d\d(?:_\dt)?\.zip", json.dumps(catalog), re.I):
        year, quarter = re.search(r"ef(20\d\d)(?:_(\d))?", link, re.I).groups()
        if int(year) >= SINCE:
            found[year] = max(found.get(year, (0, "")), (int(quarter or 9), link))
    return [link for _, (_, link) in sorted(found.items())]


def table(path):
    with zipfile.ZipFile(path) as z:
        raw = z.read(next(n for n in z.namelist() if n.lower().endswith("contratos.csv")))
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252", errors="replace")
    return csv.DictReader(io.StringIO(text, newline=""))


def key(text):
    return re.sub(r"[^A-Z0-9]", "", text.upper())


def clean(text):
    return re.sub(r'"{2,}', '"', " ".join(text.replace("¿", " ").split()))


def build(rows, town):
    """El mismo contrato se repite por cada proyecto que paga y en cada archivo: vale el más reciente."""
    found = {}
    for r in rows:
        if r["RFC_CONVOCANTE"].strip() not in TOWNS[town]["tax"]:
            continue
        amount, signed = float(r["MONTO"]), day(r["FECHA_FIRMA"])
        supplier = clean(r["CONTRATISTA"]).upper()
        found[key(r["NUMERO_CONTRATO"]), amount, signed] = {
            "id": "T-" + (r.get("ID_CONTRATO") or r["ID_CONTRATO_ADMINISTRACION"]), "number": clean(r["NUMERO_CONTRATO"]),
            "buyer": "ayuntamiento", "title": clean(r["CONTRATO"]), "procedure": r["MODALIDAD_CONTRATACION"].upper(),
            "award": signed, "amount": amount, "end": day(r["FECHA_CONCLUSION_CONTRATO"]),
            "work": (r.get("CONTRATACION") or r.get("TIPO_OBRA") or "").upper().startswith("OBRA"), "rfc": "",
            "supplier": supplier if COMPANY.search(supplier) else PERSON, "url": SITE + "/Entidades-Federativas"}
    return sorted(found.values(), key=lambda c: (c["award"], c["id"]))


if __name__ == "__main__":
    # El servidor entrega un certificado intermedio equivocado: el curl de macOS encuentra el correcto, el de Linux no.
    curl = lambda *args: subprocess.run(["curl", "-fsS", "--max-time", "600", *args], check=True, capture_output=True, text=True).stdout
    RAW.mkdir(parents=True, exist_ok=True)
    if "--local" in sys.argv:
        files = json.loads((RAW / "files.json").read_text())
    else:
        files = {link: re.search(r"last-modified: (.+)", curl("-I", SITE + link), re.I)[1].strip() for link in latest(json.loads(curl(CATALOG)))}
        known = DATA / "toluca/transfers.json"
        if known.exists() and json.loads(known.read_text())["files"] == files:
            raise SystemExit("Hacienda no ha publicado cambios")
        for link in files:
            curl("--remove-on-error", "-o", str(RAW / link.split("/")[-1]), SITE + link)
        (RAW / "files.json").write_text(json.dumps(files))
    rows = [r for link in files for r in table(RAW / link.split("/")[-1]) if r["RFC_CONVOCANTE"].strip() in {t for v in TOWNS.values() for t in v["tax"]}]
    for town in TOWNS:
        contracts = build(rows, town)
        if not contracts:
            raise SystemExit(f"Sin contratos de {TOWNS[town]['name']}: revisar el formato antes de publicar")
        (DATA / town / "transfers.json").write_text(json.dumps({"schema": "transfers.v1", "source": SITE, "files": files, "contracts": contracts},
                                                               ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(TOWNS[town]["name"] + ":", len(contracts), "contratos por", f"${sum(c['amount'] for c in contracts):,.2f}", "con IVA")
