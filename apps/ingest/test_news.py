import json

from auditor import audit
from news import build


def contract(n, amount, award="2025-09-04", rfc="AAA200101AA1", title=None, procedure="LICITACIÓN PÚBLICA"):
    return {"id": str(n), "number": f"N-{n}", "buyer": "agua", "title": title or f"OBRA {n}", "procedure": procedure, "award": award,
            "amount": amount, "rfc": rfc, "supplier": rfc, "url": "https://x"}


def data(*rows, **supplier):
    return {"source": "https://x", "contracts": list(rows), "suppliers": {
        c["rfc"]: {"name": c["rfc"], "registered": "2001-01-01", "sat69b": None, **supplier} for c in rows}}


rules = lambda d: sorted(a["rule"] for a in audit(d, "toluca"))
B, C = "BBB200101AA1", "CCC200101AA1"
assert rules(data(contract(1, 2e6), contract(2, 2.001e6, rfc=B))) == ["precios"]
assert rules(data(contract(1, 2e6), contract(2, 2.003e6, rfc=B))) == []
assert rules(data(contract(1, 2e6), contract(2, 2e6, "2025-09-12", B))) == []
assert rules(data(contract(1, 2e6), contract(2, 2.0005e6, "2025-11-01", B), contract(3, 2.001e6, rfc=C))) == ["precios"]
assert rules(data(contract(1, 2e6, title="POZO"), contract(2, 3e6, rfc=B, title="Pozo "))) == ["repetida"]
assert rules(data(contract(1, 6e6), registered="2024-01-01")) == ["reciente"]
assert rules(data(contract(1, 2e6), sat69b="Presunto")) == ["69b"]
assert rules(data(contract(1, 2e6, procedure="ADJUDICACIÓN DIRECTA POR X"))) == ["directa"]

flagged = data(contract(1, 2e6, rfc="AAAA200101AA1"), contract(2, 2e6, rfc=B), contract(3, 9e6, None, C))
found, = audit(flagged, "toluca")
NONE = {"source": "https://z", "contracts": []}
session = {"videoId": "v", "municipio": "Toluca", "sourceUrl": "https://y?v=v", "date": "2026-12-16", "title": "Sesión.", "durationMin": 9.6, "topics": {"agua": 2},
           "votes": [{"t": 100, "outcome": "unanimidad"}, {"t": 106, "outcome": "mayoria"}, {"t": 200, "outcome": "unanimidad"}],
           "money": [{"t": 1, "raw": "3,000 3,050 millones de pesos", "context": ""}]}
news = build(flagged, NONE, [session, {**session, "municipio": "Metepec"}], [], "toluca")
assert [n["kind"] for n in news] == ["cabildo", "contratos"]
assert "2 votaciones, 1 por mayoría" in news[0]["text"][1]
assert "3,050" not in json.dumps(news) and "¿" not in json.dumps(news, ensure_ascii=False)
assert "AAAA200101AA1" not in json.dumps(news)
assert [n["id"] for n in build(flagged, NONE, [], [found["id"]], "toluca") if n["kind"] == "pregunta"] == [found["id"]]
person = data(contract(1, 2e6, rfc="AAAA200101AA1"), sat69b="Presunto")
assert "AAAA200101AA1" not in json.dumps(build(person, NONE, [], [audit(person, "toluca")[0]["id"]], "toluca"))
federal = {"source": "https://z", "contracts": [{**contract(n, 1e6, award, ""), "number": number, "supplier": "Persona física"}
                                                for n, award, number in ((8, "2026-03-01", "n1"), (9, "2026-03-02", "F-9"), (10, "2024-03-02", "F-10"))]}
assert [i["label"] for n in build(flagged, federal, [], [], "toluca") if n["id"].startswith("aportaciones") for i in n["items"]] == ["OBRA 9"]
assert rules(federal) == ["precios"]
reported, = audit(federal, "toluca")
assert [n["source"] for n in build(flagged, federal, [], [reported["id"]], "toluca") if n["id"] == reported["id"]] == ["https://z"]
try:
    build(flagged, NONE, [], ["precios-0"], "toluca")
except ValueError:
    print("ok")
else:
    raise SystemExit("aceptó una alerta inexistente")
