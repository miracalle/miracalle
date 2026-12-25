"""Notas de Toluca a partir de contratos y sesiones de Cabildo. Genera packages/data/toluca/news.json.

Solo repite registros: no cita frases ni montos de los subtítulos automáticos, que suelen traer errores.
Las alertas del auditor entran únicamente si su id está en approved.json.
"""
import json
from pathlib import Path

from auditor import BUYERS, CONTRACTS, ROOT, audit, pesos

DATA = ROOT / "packages/data"
MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


def count(n, one, many):
    return f"{n} {one if n == 1 else many}"


def day(iso):
    y, m, d = iso.split("-")
    return f"{int(d)} de {MONTHS[int(m) - 1]} de {y}"


def item(c):
    # El RFC de una persona física tiene 13 caracteres.
    return {"label": c["title"], "value": c["amount"], "display": pesos(c["amount"]),
            "detail": "Persona física" if len(c["rfc"]) == 13 else c["supplier"], "url": c["url"]}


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


def month(key, rows, portal):
    buyer, ym = key
    total = sum(c["amount"] for c in rows)
    direct = sum(c["procedure"].upper().startswith("ADJUDICACIÓN DIRECTA") for c in rows)
    name = BUYERS[buyer]
    return {"id": f"contratos-{buyer}-{ym}", "date": max(c["award"] for c in rows), "kind": "contratos",
            "title": f"{name[0].upper() + name[1:]} adjudicó {count(len(rows), 'contrato', 'contratos')} "
                     f"en {MONTHS[int(ym[5:]) - 1]} de {ym[:4]}",
            "text": [f"{'Suma' if len(rows) == 1 else 'Suman'} {pesos(total)}, según Compras MX." + (f" {count(direct, 'fue adjudicación directa', 'fueron adjudicaciones directas')}." if direct else ""),
                     "El portal reúne sobre todo contratos con recursos federales y no incluye todo el gasto municipal."],
            "chart": "Monto por contrato", "items": [item(c) for c in sorted(rows, key=lambda c: -c["amount"])], "links": [], "source": portal}


def approved(a, portal):
    title = a["question"]
    for c in a["contracts"]:
        if len(c["rfc"]) == 13:
            title = title.replace(c["supplier"], "una persona física")
    return {"id": a["id"], "date": max(c["award"] or "" for c in a["contracts"]), "kind": "pregunta", "title": title,
            "text": ["Es una pregunta a partir de registros públicos, no una acusación.", a["caveat"]],
            "chart": "Monto por contrato", "items": [item(c) for c in a["contracts"]], "links": [], "source": portal}


def build(data, sessions, ids):
    months = {}
    for c in data["contracts"]:
        if c["award"]:
            months.setdefault((c["buyer"], c["award"][:7]), []).append(c)
    alerts = {a["id"]: a for a in audit(data)}
    if set(ids) - alerts.keys():
        raise ValueError(f"Alertas aprobadas que ya no existen: {sorted(set(ids) - alerts.keys())}")
    news = [session(s) for s in sessions] + [month(k, g, data["source"]) for k, g in months.items()] + [approved(alerts[i], data["source"]) for i in ids]
    return sorted(news, key=lambda n: (n["date"], n["id"]), reverse=True)


if __name__ == "__main__":
    load = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
    news = build(load(ROOT / CONTRACTS), [load(p) for p in sorted((DATA / "cabildo").glob("*.json"))], load(DATA / "toluca/approved.json"))
    (DATA / "toluca/news.json").write_text(json.dumps(news, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(news), "notas")
