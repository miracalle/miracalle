"""Coteja los artículos con sus fuentes: cada monto y fecha del texto debe salir de los contratos o documentos que cita."""
import json
import re
from collections import Counter
from datetime import date
from itertools import combinations

from contracts import DATA, DATES
from news import MONTHS

MONEY = re.compile(r"\$?(\d[\d,]*(?:\.\d+)?)( millones| M\b| mil\b)?")
DAY = re.compile(rf"(\d{{1,2}}) de ({'|'.join(MONTHS)}) de (\d{{4}})")
load = lambda town, name: json.loads((DATA / town / f"{name}.json").read_text(encoding="utf-8"))


def texts(a):
    yield from (a["title"], a["description"], a["headline"], a["lede"], a["caveat"], *a["questions"])
    yield from (f["value"] for f in a["figures"])
    yield from (t for s in a["sections"] for t in s["text"])
    yield from (i["display"] for i in a["chart"].get("items", []))


def amounts(a, rows, totals):
    own = [rows[i]["amount"] for i in a["contracts"]]
    known = own + [abs(x - y) for x, y in combinations(own, 2)] + [sum(own), *totals]
    known += [sum(rows[i]["amount"] for i in g) for g in a.get("groups", [])]
    # Los informes de auditoría escriben muchas cifras en miles de pesos.
    quoted = [float(n.replace(",", "")) for e in a.get("evidence", []) for n in re.findall(r"\d[\d,]*(?:\.\d+)?", e["text"])]
    return known + quoted + [n * 1000 for n in quoted]


def unsupported(a, rows, totals=()):
    known, days = amounts(a, rows, totals), set(a.get("dates", []))
    days |= {rows[i].get(k) for i in a["contracts"] for k in ("award", "published", *DATES)}
    for e in a.get("evidence", []):
        days |= {iso(m) for m in DAY.findall(e["text"])}
    for text in texts(a):
        for m in MONEY.finditer(text):
            if not (m[0].startswith("$") or m[2] in (" millones", " M")):
                continue
            scale = {" millones": 1e6, " M": 1e6, " mil": 1e3}.get(m[2], 1)
            digits = len(m[1].partition(".")[2])
            if not any(abs(float(m[1].replace(",", "")) * scale - n) <= scale * 10**-digits for n in known):
                yield m[0]
        for m in DAY.findall(text):
            if iso(m) not in days:
                yield "{} de {} de {}".format(*m)


def iso(found):
    d, month, y = found
    return date(int(y), MONTHS.index(month) + 1, int(d)).isoformat()


def shelf(town):
    """Contratos que puede citar cada libro y totales que puede mencionar."""
    if town == "mexico":
        data = load(town, "contracts")
        rows = data["others"] + [c for t in data["towns"] for c in t["contracts"]]
        published = data["publication"]
        totals = [t["total"] for t in data["towns"]] + [published["amount"], published["lateAmount"]]
        totals += [b[k] for b in published["buyers"] for k in ("amount", "lateAmount")]
    else:
        federal = load(town, "transfers")["contracts"]
        rows, years = load(town, "contracts")["contracts"] + federal, Counter()
        for c in federal:
            years[c["award"][:4]] += c["amount"]
        totals = list(years.values())
    return {c["id"]: c for c in rows}, totals


wrong, total, titles = [], 0, set()
for town in ("toluca", "metepec", "mexico"):
    book, (rows, totals) = load(town, "articles"), shelf(town)
    articles = book["articles"]
    assert len({a["slug"] for a in articles}) == len(articles), town
    for a in articles:
        assert a["title"] not in titles, f"Título repetido: {a['title']}"
        titles.add(a["title"])
        assert len(a["title"]) <= 48 and len(a["description"]) <= 160, (a["slug"], len(a["title"]), len(a["description"]))
        assert a["questions"] and a["caveat"] and (a["contracts"] or a["sources"]), a["slug"]
        assert all(s["url"].startswith("https://") for s in a["sources"]), a["slug"]
        assert {e["url"] for e in a.get("evidence", [])} <= {s["url"] for s in a["sources"]}, f"{a['slug']}: cita sin fuente"
        assert set(a["contracts"]) <= set(book["names"]), f"{a['slug']}: falta el nombre corto de un contrato"
        assert all(len(rows[i].get("rfc") or "x" * 12) == 12 for i in a["contracts"]), f"{a['slug']}: nombra a una persona física"
        if a["contracts"] or a.get("evidence"):
            wrong += [(a["slug"], x) for x in unsupported(a, rows, totals) if x not in a.get("estimates", [])]
    total += len(articles)
assert not wrong, "\n".join(map(str, wrong))
rows, _ = shelf("toluca")
sample = next(a for a in load("toluca", "articles")["articles"] if a["slug"] == "pozo-capultitlan-ocho-dias")
sample = {**sample, "lede": "Costó $13,400,918.99 y se firmó el 30 de diciembre de 2025."}
assert list(unsupported(sample, rows)) == ["$13,400,918.99", "30 de diciembre de 2025"]
print("ok", total, "artículos")
