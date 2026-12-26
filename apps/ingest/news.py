"""Notas de Toluca y Metepec a partir de contratos y sesiones de Cabildo. Genera packages/data/<municipio>/news.json.

Solo repite registros: no cita frases ni montos de los subtítulos automáticos, que suelen traer errores.
Las alertas del auditor entran únicamente si su id está en approved.json.
"""
import json

from auditor import audit, pesos
from contracts import DATA, TOWNS
from transfers import PERSON, key

MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


def count(n, one, many):
    return f"{n} {one if n == 1 else many}"


def day(iso):
    y, m, d = iso.split("-")
    return f"{int(d)} de {MONTHS[int(m) - 1]} de {y}"


def item(c):
    # El RFC de una persona física tiene 13 caracteres.
    return {"label": c["title"], "value": c["amount"], "display": pesos(c["amount"]),
            "detail": PERSON if len(c["rfc"]) == 13 else c["supplier"], "url": c["url"]}


def session(s):
    votes = []
    for v in s["votes"]:
        # El secretario a veces corrige el resultado segundos después: vale el último.
        if votes and v["t"] - votes[-1]["t"] < 30:
            votes.pop()
        votes.append(v)
    split = sum(v["outcome"] == "mayoria" for v in votes)
    text = [f"La grabación oficial del {day(s['date'])} dura {round(s['durationMin'])} minutos."]
    if votes:
        text.append(f"En los subtítulos automáticos se {'identifica' if len(votes) == 1 else 'identifican'} "
                    f"{count(len(votes), 'votación', 'votaciones')}"
                    + (f", {split} por mayoría." if split else ", ninguna por mayoría."))
    text.append("El conteo es automático y puede omitir votaciones. Consulta la grabación para confirmarlas.")
    top = sorted(s["topics"].items(), key=lambda t: (-t[1], t[0]))[:6]
    return {"id": "cabildo-" + s["videoId"], "date": s["date"], "kind": "cabildo", "title": s["title"].rstrip("."), "text": text,
            "chart": "Menciones por tema", "items": [{"label": k, "value": n, "display": str(n)} for k, n in top],
            "links": [{"label": f"Votación en el minuto {v['t'] // 60}", "url": f"{s['sourceUrl']}&t={v['t']}s"} for v in votes],
            "source": s["sourceUrl"]}


def month(name, buyer, ym, rows, portal):
    total = sum(c["amount"] for c in rows)
    direct = sum(c["procedure"].upper().startswith("ADJUDICACIÓN DIRECTA") for c in rows)
    return {"id": f"contratos-{buyer}-{ym}", "date": max(c["award"] for c in rows), "kind": "contratos",
            "title": f"{name[0].upper() + name[1:]} adjudicó {count(len(rows), 'contrato', 'contratos')} "
                     f"en {MONTHS[int(ym[5:]) - 1]} de {ym[:4]}",
            "text": [f"{'Suma' if len(rows) == 1 else 'Suman'} {pesos(total)}, según Compras MX." + (f" {count(direct, 'fue adjudicación directa', 'fueron adjudicaciones directas')}." if direct else ""),
                     "El portal reúne sobre todo contratos con recursos federales y no incluye todo el gasto municipal."],
            "chart": "Monto por contrato", "items": [item(c) for c in sorted(rows, key=lambda c: -c["amount"])], "links": [], "source": portal}


def reported(name, buyer, ym, rows, portal):
    note = month(name, buyer, ym, rows, portal)
    return {**note, "id": f"aportaciones-{buyer}-{ym}", "title": note["title"].replace(" adjudicó ", " firmó ") + " con fondos federales",
            "text": [note["text"][0].replace("según Compras MX", "con IVA, según el reporte trimestral a Hacienda"),
                     "Son sobre todo aportaciones para infraestructura social, que casi nunca aparecen en Compras MX."]}


def approved(a, portal):
    title = a["question"]
    for c in a["contracts"]:
        if len(c["rfc"]) == 13:
            title = title.replace(c["supplier"], "una persona física")
    return {"id": a["id"], "date": max(c["award"] or "" for c in a["contracts"]), "kind": "pregunta", "title": title,
            "text": ["Es una pregunta a partir de registros públicos, no una acusación.", a["caveat"]],
            "chart": "Monto por contrato", "items": [item(c) for c in a["contracts"]], "links": [], "source": portal}


def monthly(tell, rows, town, portal):
    months = {}
    for c in rows:
        if c["award"]:
            months.setdefault((c["buyer"], c["award"][:7]), []).append(c)
    return [tell(TOWNS[town]["called"][buyer], buyer, ym, g, portal) for (buyer, ym), g in months.items()]


def build(data, transfers, sessions, ids, town):
    alerts = {a["id"]: approved(a, book["source"]) for book in (transfers, data) for a in audit(book, town)}
    if set(ids) - alerts.keys():
        raise ValueError(f"Alertas aprobadas que ya no existen: {sorted(set(ids) - alerts.keys())}")
    listed = {key(c["number"]) for c in data["contracts"]}
    federal = [c for c in transfers["contracts"] if c["award"] >= "2025" and key(c["number"]) not in listed]
    news = ([session(s) for s in sessions if s["municipio"] == TOWNS[town]["name"]] + monthly(month, data["contracts"], town, data["source"])
            + monthly(reported, federal, town, transfers["source"]) + [alerts[i] for i in ids])
    return sorted(news, key=lambda n: (n["date"], n["id"]), reverse=True)


if __name__ == "__main__":
    load = lambda p: json.loads(p.read_text(encoding="utf-8"))
    sessions = [load(p) for p in sorted((DATA / "cabildo").glob("*.json"))]
    for town in TOWNS:
        book = DATA / town
        news = build(load(book / "contracts.json"), load(book / "transfers.json"), sessions, load(book / "approved.json"), town)
        (book / "news.json").write_text(json.dumps(news, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(TOWNS[town]["name"] + ":", len(news), "notas")
