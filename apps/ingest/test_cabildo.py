"""One runnable check for the cabildo extractor.

Runs extract() on a saved transcript fixture (session 62, a real 130-min
ordinary session) and asserts the deterministic metrics, then validates the
record against the v1 schema. No network.

    uv run --no-project --with jsonschema apps/ingest/test_cabildo.py
"""
import json
import os

from cabildo import extract, _ordinal

HERE = os.path.dirname(__file__)
FIXTURE = os.path.join(HERE, "fixtures", "tr_622.json")
SCHEMA = os.path.join(HERE, "..", "..", "packages", "contracts", "cabildo-session.v1.schema.json")


def test_ordinal():
    assert _ordinal("sexagésima segunda".split()) == 62
    assert _ordinal(["noveno"]) == 9
    assert _ordinal("décima cuarta".split()) == 14
    assert _ordinal(["hola"]) is None


def test_extract_session_62():
    segs = json.load(open(FIXTURE, encoding="utf-8"))
    session = {
        "videoId": "LRLKwWA-f38",
        "title": "Sexagésima Segunda Sesión de Cabildo Ordinario",
        "published": "2026-11-05",
    }
    rec = extract(session, segs)
    assert rec["type"] == "ordinaria", rec["type"]
    assert rec["sessionNumber"] == 62, rec["sessionNumber"]
    assert rec["agendaPoints"] == 9, rec["agendaPoints"]
    assert rec["date"] == "2026-11-05", rec["date"]
    assert rec["durationMin"] > 120, rec["durationMin"]
    outcomes = {v["outcome"] for v in rec["votes"]}
    assert "unanimidad" in outcomes and "mayoria" in outcomes, outcomes
    assert any("millones" in m["raw"] for m in rec["money"]), rec["money"]
    assert rec["topics"].get("presupuesto", 0) >= 1
    return rec


def test_schema_valid():
    import jsonschema

    rec = test_extract_session_62()
    jsonschema.validate(rec, json.load(open(SCHEMA, encoding="utf-8")))


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print("ok", name)
    print("all checks passed")
