"""One runnable check for the cabildo extractor.

Runs extract() on a saved transcript fixture (session 62, a real 130-min
ordinary session) and asserts the deterministic metrics, then validates the
record against the v1 schema. No network.

    uv run --no-project --with jsonschema apps/ingest/test_cabildo.py
"""
import json
import os

import cabildo
from cabildo import extract, _ordinal

HERE = os.path.dirname(__file__)
FIXTURE = os.path.join(HERE, "fixtures", "tr_622.json")
SCHEMA = os.path.join(HERE, "..", "..", "packages", "contracts", "cabildo-session.v1.schema.json")


def test_ordinal():
    assert _ordinal("sexagésima segunda".split()) == 62
    assert _ordinal(["noveno"]) == 9
    assert _ordinal("décima cuarta".split()) == 14
    assert _ordinal("nonagesima sexta".split()) == 96
    assert _ordinal(["hola"]) is None


def test_extract_session_62():
    segs = json.load(open(FIXTURE, encoding="utf-8"))
    session = {
        "videoId": "LRLKwWA-f38",
        "title": "Sexagésima Segunda Sesión de Cabildo Ordinario",
        "published": "2026-11-05",
        "municipio": "Toluca",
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


def test_split_captions_and_amounts():
    segs = [{"start": 5.0, "text": "se aprueba el acta de la sesión extraordinaria aprobado por"},
            {"start": 9.0, "text": "unanimidad se gastaron 3 mil 500 millones"},
            {"start": 14.0, "text": "de pesos otros $20 millones y $5 millones más 1,250.50 pesos en 2026"}]
    rec = extract({"videoId": "x", "title": "Décima Sesión de Cabildo Ordinario", "published": "2026-01-01", "municipio": "Toluca"}, segs)
    assert rec["type"] == "ordinaria"
    assert [(v["t"], v["outcome"]) for v in rec["votes"]] == [(5, "unanimidad")]
    assert [(m["t"], m["raw"]) for m in rec["money"]] == [
        (9, "3 mil 500 millones de pesos"), (14, "$20 millones"), (14, "$5 millones"), (14, "1,250.50 pesos")], rec["money"]


def test_dates():
    cabildo._get = lambda url: b"""<feed><published>2019-10-10T17:15:52+00:00</published>
      <entry><yt:videoId>a</yt:videoId><published>2026-12-18T02:48:42+00:00</published>
      <media:title>D\xc3\xa9cima Sesi\xc3\xb3n Extraordinaria de Cabildo</media:title></entry></feed>"""
    session, = cabildo.list_sessions("Toluca")
    assert session["published"] == "2026-12-17", session
    spoken = lambda text: extract(session, [{"start": 0, "text": text}])["date"]
    assert spoken("acta del 9 de diciembre de 2026, hoy, miércoles 16 de diciembre del año 2026, a más tardar el 18 de diciembre de 2026") == "2026-12-16"
    assert spoken("siendo las 12 horas con 44 minutos del 14 de diciembre del 2026. A más tardar el 17 de diciembre de 2026") == "2026-12-14"
    assert spoken("acta del 9 de diciembre de 2026") == "2026-12-09"
    assert spoken("el 3 de enero de 2026 y el 7 de enero de 2027") == "2026-12-17"


def test_repeated():
    saved = [{"municipio": "Toluca", "title": "Sesión Solemne de Cabildo", "date": "2026-03-01"}]
    video = {"municipio": "Toluca", "title": "Sesión Solemne de Cabildo", "published": "2026-03-02"}
    assert cabildo.repeated(video, saved)
    assert not cabildo.repeated({**video, "published": "2026-09-15"}, saved)
    assert not cabildo.repeated({**video, "municipio": "Metepec"}, saved)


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
