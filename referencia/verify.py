# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema==4.26.0"]
# ///
"""Run with uv run verify.py. Only fictional data in a temporary in-memory database."""
import json
import sqlite3
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

from jsonschema import Draft202012Validator, ValidationError

root = Path(__file__).parent
db = sqlite3.connect(":memory:")
db.executescript((root / "model.sql").read_text())
sql = db.execute
pages = {p.stem: json.loads(p.read_text()) for p in (root / "seo").glob("*.jsonld")}
case, video, hub, news = (pages[k] for k in ("case", "video-case", "hub", "news"))


def ts(iso):
    return int(datetime.fromisoformat(iso).timestamp())


def path(url):
    assert url.startswith("https://example.org/")
    return urlparse(url).path


def rejects(error, fn, *args):
    try:
        fn(*args)
    except error:
        return
    raise AssertionError(f"Expected {error.__name__} for {args}")


def register(code, name, template, private=0, version=1):
    Draft202012Validator.check_schema(template)
    sql("INSERT OR IGNORE INTO topic VALUES (?,?,?)", (code, name, private))
    sql("INSERT INTO topic_version VALUES (?,?,?)", (code, version, json.dumps(template)))


def submit(rid, cid, topic, when, data, text=None, consent=0, version=1):
    row = sql("SELECT attributes_schema FROM topic_version WHERE topic=? AND version=?",
              (topic, version)).fetchone()
    if not row:
        raise ValueError("Unknown form version")
    Draft202012Validator(json.loads(row[0])).validate(data)
    sql("""INSERT INTO report(id,case_id,topic,version,submitted_at,narrative,attributes,allow_public_media)
           VALUES (?,?,?,?,?,?,?,?)""", (rid, cid, topic, version, when, text, json.dumps(data), consent))


def rows(view):
    return sql("SELECT * FROM " + view).fetchall()


schemas = {p.name.split(".")[0]: json.loads(p.read_text()) for p in (root / "types").glob("*.schema.json")}
register("bache", "Bache", schemas["bache"])
register("inundacion", "Inundación", schemas["inundacion"])
register("general", "Otro", schemas["general"])
register("violencia", "Violencia", schemas["general"], private=1)
register("propuesta", "Propuesta", schemas["general"])
start, later = ts(case["datePublished"]), ts(case["dateModified"])
flood = ts(video["mainEntity"]["uploadDate"])
first, second = map(path, news["citation"])
assert first == path(case["url"])
assert case["isPartOf"]["@id"] == hub["url"]

for i, topic in enumerate(["bache", "bache", "inundacion", "propuesta", "violencia"], 1):
    sql("INSERT INTO civic_case VALUES (?,?,?,?)", (i, topic, int(i >= 4), start))

submit(1, 1, "bache", start, {}, consent=1)
submit(2, 1, "general", later, {"tema_sugerido": "Pavimento"}, "PRIVADO", consent=1)
submit(3, 2, "bache", start, {"con_agua": True, "carril": "izquierdo"})
submit(4, 3, "inundacion", flood, {"recurrente": True}, consent=1)
submit(5, 4, "propuesta", start, {}, "Más rutas de transporte nocturno")
submit(6, 5, "violencia", start, {}, "PRIVADO")
submit(7, 2, "bache", later, {}, consent=1)
rejects(ValidationError, submit, 8, 1, "bache", start, {"diametro_estimado_cm": -3})
rejects(ValidationError, submit, 8, 1, "bache", start, {"recurrente": True})
rejects(ValueError, submit, 8, 1, "bache", start, {}, None, 0, 99)
register("bache", "Bache", {"type": "object", "required": ["nuevo_campo"]}, version=2)
rejects(sqlite3.IntegrityError, sql, "UPDATE topic_version SET attributes_schema='{}' WHERE topic='bache'")
rejects(ValidationError, submit, 8, 1, "bache", start, {}, None, 0, 2)
assert sql("SELECT version FROM report WHERE id=1").fetchone() == (1,)

for i, url, title, desc, pub, mod in [
    (1, first, case["name"], case["description"], start, later),
    (2, second, "Bache en calle Muestra", "Reparación confirmada", start, later),
    (3, path(video["url"]), video["name"], video["mainEntity"]["description"], flood, flood),
    (5, "/reportes/restringido", "PRIVADO", "PRIVADO", start, later)
]:
    sql("INSERT INTO case_page VALUES (?,?,?,?,?,?,?,?,NULL,NULL)", (i, url, title, desc, "Toluca", pub, mod, "reviewer"))
    sql("INSERT INTO case_area VALUES (?, '15106')", (i,))
sql("UPDATE civic_case SET restricted=0 WHERE id=5")
assert len(rows("public_cases")) == 3 and len(rows("public_areas")) == 3
assert sql("SELECT COUNT(*) FROM report WHERE case_id=1").fetchone()[0] == 2
rejects(sqlite3.IntegrityError, sql, "INSERT INTO case_page SELECT * FROM case_page WHERE case_id=1")

for rid, file, caption in [
    (1, "/media/antes.webp", "Antes"),
    (2, path(case["primaryImageOfPage"]["contentUrl"]), case["primaryImageOfPage"]["caption"]),
    (3, "/media/sin-permiso.webp", "PRIVADO"),
    (4, path(video["mainEntity"]["contentUrl"]), "Paso inundado"),
    (6, "/media/restringido.webp", "PRIVADO"),
    (7, path(news["image"][1]), "Después")
]:
    movie = rid == 4
    sql("INSERT INTO evidence VALUES (?,?,?,?,NULL)", (rid, rid, "video/mp4" if movie else "image/jpeg", f"PRIVADO/{rid}"))
    sql("INSERT INTO media_release VALUES (?,?,?,?,?,?,?,?,NULL)",
        (rid, "video" if movie else "photo", file, caption,
         path(video["mainEntity"]["thumbnailUrl"]) if movie else None,
         video["mainEntity"]["transcript"] if movie else None,
         flood if movie else start if rid == 1 else later, "reviewer"))

assert len(rows("public_media")) == 4
assert set(map(path, news["image"])) <= {r[2] for r in rows("public_media")}
sql("INSERT INTO authority VALUES (1,'Obras de Ejemplo','Municipal')")
sql("INSERT INTO authority VALUES (2,'Agencia de Ejemplo','Estatal')")
for i in (1, 2, 5):
    sql("INSERT INTO referral VALUES (?,?,?,'portal','PRIVADO',?,?, 'PRIVADO')",
        (i, i, 2 if i == 5 else 1, start, start + 600))
rejects(sqlite3.IntegrityError, sql, "UPDATE referral SET received_at=sent_at-1 WHERE id=1")
assert len(rows("public_referrals")) == 2
for i in (1, 2):
    sql("INSERT INTO case_event VALUES (?,?,?,'closure_claim',?,'PRIVADO','Cierre oficial',?)",
        (i, i, i, later-86400, later))
assert all(r[1] != "confirmed_fixed" for r in rows("public_timeline"))
rejects(sqlite3.IntegrityError, sql, "UPDATE case_event SET referral_id=2 WHERE id=1")
sql("INSERT INTO case_event VALUES (3,1,NULL,'still_present',?,'PRIVADO','Sigue igual',?)", (later, later))
sql("INSERT INTO case_event VALUES (4,2,NULL,'confirmed_fixed',?,'PRIVADO','Reparado',?)", (later, later))
sql("INSERT INTO case_event VALUES (5,1,NULL,'other',?,'PRIVADO','PRIVADO',NULL)", (later,))
assert len(rows("public_timeline")) == 4

for i, page, kind in [(1, hub, "hub"), (2, news, "news")]:
    author = page.get("author", {})
    sql("INSERT INTO publication VALUES (?,?,?,?,?,?,?,?,?,NULL,NULL)",
        (i, kind, path(page["url"]), page.get("headline") or page["name"], page["description"],
         author.get("name"), author.get("url"), ts(news["datePublished"]), ts(news["dateModified"])))
    for cid in (1, 2):
        sql("INSERT INTO publication_case VALUES (?,?)", (i, cid))
assert len(rows("public_publications")) == 2
assert {path(item["url"]) for item in hub["mainEntity"]["itemListElement"]} == {first, second}
assert len(rows("public_citations")) == 4
rejects(sqlite3.IntegrityError, sql, "UPDATE publication SET byline=NULL WHERE kind='news'")
assert not rows("search_pages") and not rows("search_media")
sql("UPDATE case_page SET search_approved_at=published_at")
sql("UPDATE publication SET search_approved_at=published_at")
assert len(rows("search_pages")) == 5 and len(rows("search_media")) == 4
db.create_function("unixepoch", 0, lambda: ts(news["datePublished"]) + 86400)
assert rows("news_sitemap") == [(path(news["url"]), news["headline"], ts(news["datePublished"]))]
db.create_function("unixepoch", 0, lambda: ts(news["datePublished"]) + 172801)
assert not rows("news_sitemap") and len(rows("search_pages")) == 5
for (view,) in sql("SELECT name FROM sqlite_schema WHERE type='view'"):
    assert "PRIVADO" not in str(rows(view)), view

sql("UPDATE media_release SET revoked_at=? WHERE evidence_id=2", (later+1,))
assert len(rows("public_media")) == len(rows("search_media")) == 3
assert not {path(news["image"][0])} & {r[2] for r in rows("search_media")}
sql("UPDATE civic_case SET restricted=1 WHERE id=1")
assert not rows("public_publications") and not rows("public_citations")
assert len(rows("search_pages")) == 2
assert all(row[0] != first for row in rows("public_media") + rows("public_timeline") + rows("public_referrals"))
sql("UPDATE civic_case SET topic='general' WHERE id=5")
assert len(rows("public_cases")) == 2
sql("UPDATE case_page SET withdrawn_at=? WHERE case_id=3", (later,))
assert len(rows("public_cases")) == 1 and len(rows("public_media")) == 1
assert not sql("PRAGMA foreign_key_check").fetchall()
assert sql("PRAGMA integrity_check").fetchone() == ("ok",)
print("PASS · 5 cases, 7 reports, form versions, referrals, disputes, privacy, withdrawal, SEO links and News window")
