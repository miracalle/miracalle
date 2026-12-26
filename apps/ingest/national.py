"""Contratos de los ayuntamientos de México en Compras MX, por municipio, y publicación tardía en todo el país.

  python3 apps/ingest/national.py   genera packages/data/mexico/contracts.json con los archivos de contracts.py --fetch

No guarda proveedores: varios son personas físicas y las alertas sobre empresas las revisa una persona.
"""
import json
import re
import unicodedata
from collections import Counter
from datetime import date
from statistics import median

from contracts import FILES, PORTAL, RAW, ROOT, day, read

OUT = ROOT / "packages/data/mexico/contracts.json"
ARTICLES = OUT.parent / "articles.json"
NAMES = ROOT / "packages/contracts"
LONGER = {"DR ARROYO": "DOCTOR ARROYO", "PUE ALTEPEXI DIRECCION DE OBRAS PUBLICAS 821013837": "ALTEPEXI"}
STATES = {"AGUASCALIENTES": "01", "BAJA CALIFORNIA": "02", "BAJA CALIFORNIA SUR": "03", "CAMPECHE": "04",
          "COAHUILA DE ZARAGOZA": "05", "COLIMA": "06", "CHIAPAS": "07", "CHIHUAHUA": "08", "CIUDAD DE MÉXICO": "09",
          "DURANGO": "10", "GUANAJUATO": "11", "GUERRERO": "12", "HIDALGO": "13", "JALISCO": "14", "MÉXICO": "15",
          "MICHOACÁN DE OCAMPO": "16", "MORELOS": "17", "NAYARIT": "18", "NUEVO LEÓN": "19", "OAXACA": "20",
          "PUEBLA": "21", "QUERÉTARO": "22", "QUINTANA ROO": "23", "SAN LUIS POTOSÍ": "24", "SINALOA": "25",
          "SONORA": "26", "TABASCO": "27", "TAMAULIPAS": "28", "TLAXCALA": "29",
          "VERACRUZ DE IGNACIO DE LA LLAVE": "30", "YUCATÁN": "31", "ZACATECAS": "32"}
# Dependencia del estado de Hidalgo registrada como gobierno municipal.
SKIP = {("SECRETARIA DE GOBIERNO", "13")}
# PEF, anexo 9: tope por obra adjudicada directamente, sin IVA, para el presupuesto de obra más pequeño.
CEILING = {"2024": 458_000, "2025": 479_000, "2026": 499_000}
KINDS = {"LICITACIÓN": "licitacion", "INVITACIÓN": "invitacion", "ADJUDICACIÓN": "directa"}


def plain(text):
    text = unicodedata.normalize("NFD", re.sub(r"\(.*?\)", "", text))
    return re.sub(r"\W+", " ", "".join(c for c in text if unicodedata.category(c) != "Mn")).strip().upper()


def names():
    found = {t["code"]: t["name"] for state in json.loads((NAMES / "towns.json").read_text()).values() for t in state}
    return found | json.loads((NAMES / "service-names.json").read_text())


def locate(row, towns):
    """La clave de la unidad compradora lleva la del INEGI, pero algunas están mal: manda el nombre."""
    buyer, state, code = plain(row["Institución"]), STATES[row["Descripción Ramo"]], row["Clave de la UC"][1:6]
    buyer = LONGER.get(buyer, buyer)
    if code[:2] == state and plain(towns.get(code, "")) == buyer:
        return code
    found = [c for c, name in towns.items() if c[:2] == state and plain(name).startswith(buyer)]
    found = [c for c in found if plain(towns[c]) == buyer] or found
    if len(found) != 1:
        raise ValueError(f"Municipio sin identificar: {row['Institución']}, {row['Descripción Ramo']}, {row['Clave de la UC']}")
    return found[0]


def contract(r):
    if r["Moneda"] != "MXN":
        raise ValueError(f"Moneda distinta: {r['Código del contrato']}")
    return {"id": r["Código del contrato"], "title": r["Título del contrato"], "amount": float(r["Importe DRC"]),
            "way": KINDS[r["Tipo Procedimiento"].split(" ")[0]], "work": r["Tipo de contratación"] == "OBRA PÚBLICA",
            "award": day(r["Fecha de fallo"]), "start": day(r["Fecha de inicio del contrato"]),
            "end": day(r["Fecha de fin del contrato"]), "signed": day(r["Fecha de firma del contrato"]),
            "extended": day(r["Fecha fin último conv"]), "published": day(r["Fecha de publicación"]), "capped": "MONTOS MÁXIMOS" in r["Tipo Procedimiento"],
            "page": re.search(r"/detalle/([0-9a-f]+)/", r["Dirección del anuncio"])[1]}


def gap(start, end):
    return (date.fromisoformat(end) - date.fromisoformat(start)).days


def signals(contracts):
    works = [c for c in contracts if c["work"]]
    signed = [c for c in works if c["signed"]]
    closed = [c for c in works if c["award"] and c["award"][:4] in ("2024", "2025")]
    return {"total": round(sum(c["amount"] for c in contracts), 2), "works": len(works),
            **{way: sum(c["way"] == way for c in contracts) for way in KINDS.values()},
            "signed": len(signed), "late": sum(gap(c["start"], c["signed"]) > 30 for c in signed),
            "closed": len(closed), "december": sum(c["award"][5:7] == "12" for c in closed),
            "near": sum(c["way"] == "directa" and c["capped"] and bool(c["award"])
                        and 0.95 <= c["amount"] / CEILING[c["award"][:4]] <= 1 for c in works),
            "after": sum(gap(max(c["end"], c["extended"] or ""), c["published"]) > 1 for c in contracts)}


def publication(rows):
    """Contratos que aparecieron en la plataforma cuando su plazo, con ampliaciones, ya había terminado."""
    count, money, late, owed = Counter(), Counter(), Counter(), Counter()
    delays, short, million, works = [], 0, 0, 0
    for r in rows:
        published, end = day(r["Fecha de publicación"]), day(r["Fecha de fin del contrato"])
        way = KINDS.get(r["Tipo Procedimiento"].split(" ")[0])
        works += r["Tipo de contratación"] == "OBRA PÚBLICA"
        if r["Moneda"] != "MXN" or not published or not end or r["Tipo Procedimiento"].startswith("ENTRE"):
            continue
        term = gap(day(r["Fecha de inicio del contrato"]) or end, end) + 1
        end = max(end, day(r["Fecha fin último conv"]) or end)
        amount = float(r["Importe DRC"] or 0)
        # Los datos abiertos adelantan un día algunas publicaciones: se pide más de uno de diferencia.
        delay = gap(end, published)
        after = delay > 1
        if after:
            delays.append(delay)
            short += term <= 30
            million += amount >= 1e6
        for key in ("all", way, r["Institución"]):
            count[key] += 1
            money[key] += amount
            late[key] += after
            owed[key] += after * amount
    keys = [k for k in count if k not in ("all", None, *KINDS.values())]
    row = lambda k: {"contracts": count[k], "amount": round(money[k]), "late": late[k], "lateAmount": round(owed[k])}
    over = {name: sum(d > n for d in delays) for name, n in (("month", 30), ("half", 180), ("year", 365))}
    return {**row("all"), "direct": row("directa"), "works": works, "median": median(delays), **over, "short": short, "million": million,
            "buyers": [{"name": k, **row(k)} for k in sorted(keys, key=lambda k: -late[k])[:8]]}


def build(rows, towns):
    found = {}
    for r in rows:
        if r["Tipo de Institución"] != "GM" or (plain(r["Institución"]), STATES[r["Descripción Ramo"]]) in SKIP:
            continue
        found.setdefault(locate(r, towns), []).append(contract(r))
    for contracts in found.values():
        contracts.sort(key=lambda c: (c["award"] or c["start"], c["id"]))
    return [{"code": code, "name": towns[code], **signals(found[code]), "contracts": found[code]} for code in sorted(found)]


def cited(rows, towns):
    """Contratos de otras instituciones que citan los artículos."""
    ids = {i for a in json.loads(ARTICLES.read_text())["articles"] for i in a["contracts"]}
    ids -= {c["id"] for t in towns for c in t["contracts"]}
    found = {r["Código del contrato"]: {**contract(r), "buyer": r["Institución"]} for r in rows if r["Código del contrato"] in ids}
    if missing := ids - set(found):
        raise ValueError(f"Contratos citados que no están: {sorted(missing)}")
    return [found[i] for i in sorted(found)]


if __name__ == "__main__":
    rows = [r for y in FILES for r in read(RAW / f"{y}.csv")]
    towns = build(rows, names())
    if len(towns) < 300:
        raise SystemExit(f"Solo {len(towns)} municipios: revisar el formato antes de publicar")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"schema": "mexico-contracts.v1", "source": PORTAL, "years": sorted(FILES),
                               "publication": publication(rows), "others": cited(rows, towns), "towns": towns},
                              ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(towns), "municipios,", sum(len(t["contracts"]) for t in towns), "contratos")
