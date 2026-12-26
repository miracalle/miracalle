"""Coteja los artículos con sus fuentes: cada monto y fecha del texto debe salir de los contratos o documentos que cita."""
import json
import re
from collections import Counter
from datetime import date
from itertools import combinations

from contracts import DATA, DATES
from news import MONTHS

MONEY = re.compile(r"\$?(\d[\d,]*(?:\.\d+)?)( millones| M\b| mil\b)?")
PERSON = re.compile(r"\b[A-ZÑ]{4}\d{6}[A-Z0-9]{3}\b")
LINK = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
DAY = re.compile(rf"(\d{{1,2}}) de ({'|'.join(MONTHS)}) de (\d{{4}})")
load = lambda town, name: json.loads((DATA / town / f"{name}.json").read_text(encoding="utf-8"))


def strings(node, skip=("type", "ref", "leftRef", "rightRef", "contracts", "months")):
    """Todo el texto que se lee en una nota, sin claves ni referencias."""
    if isinstance(node, dict):
        yield from (t for k, v in node.items() if k not in skip for t in strings(v, skip))
    elif isinstance(node, list):
        yield from (t for v in node for t in strings(v, skip))
    elif isinstance(node, str):
        yield LINK.sub(r"\1", node)


def texts(a):
    yield from strings([a[k] for k in ("title", "description", "headline", "lede", "body")])


def refs(node):
    if isinstance(node, dict):
        yield from (v for k, v in node.items() if k in ("ref", "leftRef", "rightRef"))
        yield from (r for v in node.values() for r in refs(v))
    elif isinstance(node, list):
        yield from (r for v in node for r in refs(v))
    elif isinstance(node, str):
        yield from (m[1] for m in LINK.findall(node))


def quotes(a):
    yield from (q for s in a["sources"].values() for q in s.get("quotes", []))
    yield from (q for b in a["body"] if b["type"] == "document" for q in b["quotes"])


def amounts(a, rows, totals):
    own = [rows[i]["amount"] for i in a["contracts"]]
    known = own + [abs(x - y) for x, y in combinations(own, 2)] + [sum(own), *totals]
    known += [sum(rows[i]["amount"] for i in g) for g in a.get("groups", [])]
    # Los informes de auditoría escriben muchas cifras en miles de pesos.
    quoted = [float(n.replace(",", "")) for q in quotes(a) for n in re.findall(r"\d[\d,]*(?:\.\d+)?", q)]
    return known + quoted + [n * 1000 for n in quoted]


def unsupported(a, rows, totals=()):
    known, days = amounts(a, rows, totals), set(a.get("dates", []))
    days |= {rows[i].get(k) for i in a["contracts"] for k in ("award", "published", *DATES)}
    for q in quotes(a):
        days |= {iso(m) for m in DAY.findall(q)}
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


wrong, total, titles, layouts = [], 0, set(), {}
for town in ("toluca", "metepec", "mexico"):
    book, (rows, totals) = load(town, "articles"), shelf(town)
    articles = book["articles"]
    assert len({a["slug"] for a in articles}) == len(articles), town
    for a in articles:
        assert a["title"] not in titles, f"Título repetido: {a['title']}"
        titles.add(a["title"])
        layout = tuple(b["type"] for b in a["body"])
        assert layout not in layouts, f"{a['slug']} repite la estructura de {layouts[layout]}"
        layouts[layout] = a["slug"]
        assert len(a["title"]) <= 48 and len(a["description"]) <= 160, (a["slug"], len(a["title"]), len(a["description"]))
        assert a["sources"] or a["contracts"], a["slug"]
        assert all(s["url"].startswith("http") for s in a["sources"].values()), a["slug"]
        lost = {r for r in refs(a["body"]) if r.split(":")[0] not in a["sources"] and r not in book["names"]}
        assert not lost, f"{a['slug']}: referencias sin fuente {lost}"
        assert set(a["contracts"]) <= set(book["names"]), f"{a['slug']}: falta el nombre corto de un contrato"
        assert all(len(rows[i].get("rfc") or "x" * 12) == 12 for i in a["contracts"]), f"{a['slug']}: nombra a una persona física"
        assert not PERSON.search(json.dumps(a, ensure_ascii=False)), f"{a['slug']}: RFC de una persona física"
        wrong += [(a["slug"], x) for x in unsupported(a, rows, totals) if x not in a.get("estimates", [])]
    total += len(articles)
assert not wrong, "\n".join(map(str, wrong))
rows, _ = shelf("toluca")
sample = next(a for a in load("toluca", "articles")["articles"] if a["slug"] == "pozo-capultitlan-ocho-dias")
sample = {**sample, "lede": "Costó $13,400,918.99 y se firmó el 30 de diciembre de 2025.", "body": []}
assert list(unsupported(sample, rows)) == ["$13,400,918.99", "30 de diciembre de 2025"]
print("ok", total, "artículos")
