"""Check the actual public HTTP responses, including all sitemap and internal links."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from html import escape
from datetime import datetime, timezone
import base64
import hashlib
import csv
import io
import json
import os
from pathlib import Path
import struct
import sys
import subprocess
from xml.etree.ElementTree import fromstring
from urllib.parse import urlsplit

ORIGIN = "https://miracalle.mx"
APP_STORE_ID = "6847357785"
APP_STORE_URL = "https://apps.apple.com/mx/app/miracalle-servicios-urbanos/id" + APP_STORE_ID
PLAY_ID = "mx.miracalle.app"
PLAY_URL = "https://play.google.com/store/apps/details?id=" + PLAY_ID
ORGANIZATION = "https://github.com/miracalle"
REPOSITORY = ORGANIZATION + "/miracalle"
base = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3214"
if base not in (ORIGIN, "http://127.0.0.1:3214"):
    raise ValueError(base)


def get(path, status=200):
    assert path.startswith("/") and not path.startswith("//")
    content = subprocess.check_output(["curl", "-sS", "--compressed", "--retry", "2", "--max-time", "25",
                                      "-w", "%{http_code}", base + path])
    assert content[-3:].decode() == str(status), (path, content[-3:])
    return content[:-3]


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.title = ""
        self.h1 = 0
        self.links = set()
        self.meta = {}
        self.graph = []
        self.in_head = self.in_title = self.schema = False
        self.feed(data)
        self.close()

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "head":
            self.in_head = True
        if tag == "title" and self.in_head:
            self.in_title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "html":
            assert attr["lang"] == "es-MX"
        if tag == "meta":
            self.meta[attr.get("name") or attr.get("property")] = attr.get("content", "")
        if tag == "link" and attr.get("type") == "application/atom+xml":
            assert attr.get("rel") == "alternate" and self.in_head
            self.meta["atom"] = attr["href"]
        if tag == "link" and attr.get("rel") == "manifest":
            self.meta["manifest"] = attr["href"]
        if tag == "link" and attr.get("rel") == "canonical":
            assert "canonical" not in self.meta
            self.meta["canonical"] = attr["href"]
        if tag == "a" and attr.get("href", "").startswith("/"):
            self.links.add(urlsplit(attr["href"]).path)
        if tag == "script" and attr.get("type") == "application/ld+json":
            self.schema = True

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.schema = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.schema:
            self.graph.extend(json.loads(data).get("@graph", []))


def paths(file, images):
    xml = fromstring(get(file))
    urls = [loc.text for loc in xml.findall("./*/{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    assert urls and all(u.startswith(ORIGIN + "/") for u in urls)
    if xml.tag.endswith("sitemapindex"):
        return [p for u in urls for p in paths(urlsplit(u).path, images)]
    for element, link in zip(xml, urls, strict=True):
        locations = [n.text for n in element.findall("./*/{http://www.google.com/schemas/sitemap-image/1.1}loc")]
        assert locations and all(p.startswith(ORIGIN+"/") for p in locations)
        images[urlsplit(link).path] = locations
    return [urlsplit(u).path for u in urls]


def check(path):
    data = get(path).decode()
    page = Page(data)
    assert page.title and page.h1 == 1 and page.meta["description"], path
    assert len(page.title) <= 60 and len(page.meta["description"]) <= 160, (path, len(page.title), len(page.meta["description"]))
    assert "noindex" not in page.meta["robots"], path
    assert page.meta["atom"] == ORIGIN + "/novedades.xml"
    assert page.meta["manifest"] == "/manifest.webmanifest", path
    assert page.meta["apple-itunes-app"] == "app-id=" + APP_STORE_ID, path
    for name in ("canonical", "og:url"):
        assert page.meta[name] == ORIGIN + path or (path == "/" and page.meta[name] == ORIGIN), path
    assert page.meta["og:image"].startswith(ORIGIN + "/"), path
    assert page.meta["og:image"] == page.meta["twitter:image"], path
    assert page.meta["og:image:alt"] == page.meta["twitter:image:alt"] != "", path
    assert (page.meta["og:image:width"],page.meta["og:image:height"]) == ("1200","630"), path
    assert any(n.get("url") == ORIGIN + path for n in page.graph), path
    assert path == "/" or any(n["@type"] == "BreadcrumbList" for n in page.graph), path
    editor, = [n for n in page.graph if n.get("@id") == ORIGIN + "/#editor"]
    assert editor["@type"] == "Organization" and ORGANIZATION in editor["sameAs"], path
    assert editor["contactPoint"]["email"] == "soporte@miracalle.mx", path
    assert f'href="{REPOSITORY}"' in data, path
    if path == "/app":
        assert f'href="{APP_STORE_URL}"' in data and 'src="/app-store-mx.svg"' in data
        assert f'href="{PLAY_URL}"' in data and 'src="/google-play-mx.png"' in data
        assert any(n.get("significantLink") == [APP_STORE_URL, PLAY_URL] for n in page.graph)
        assert 'href="/#reportar"' in data and 'id="sin-conexion"' in data
    if path in ("/", "/mapa", "/mapa/cdmx/solicitudes"):
        assert "/previews/mapa-celular.webp" in data and 'src="/previews/mapa.webp"' in data and 'href="/#reportar"' in data, path
        assert "Solicitudes por colonia" in data and "Locatel · 2022" in data, path
        assert "https://datos.cdmx.gob.mx/dataset/0311" in data and "OpenStreetMap" in data
    if path.startswith("/mx/"):
        area = path.split("/")[3]
        assert f'href="/#reportar?area={area}' in data, path
    if path in ("/ayuda", "/privacidad"):
        assert 'href="mailto:soporte@miracalle.mx"' in data and "en activación" not in data, path
    if path in ("/ayuda", "/datos"):
        assert f'href="{REPOSITORY}/issues/new?template=corregir-datos.yml"' in data, path
    if path == "/datos":
        for suffix in ("/tree/main/apps/ingest", "/blob/main/packages/contracts/references.json"):
            assert f'href="{REPOSITORY}{suffix}"' in data
    assert "localhost:3214" not in data, path
    return page


def offline_bundle(pages):
    manifest = json.loads(get("/manifest.webmanifest"))
    assert {"platform":"itunes","id":APP_STORE_ID,"url":APP_STORE_URL} in manifest["related_applications"]
    assert {"platform":"play","id":PLAY_ID,"url":PLAY_URL} in manifest["related_applications"]
    assert not manifest.get("prefer_related_applications")
    assert manifest["display"] == "standalone" and manifest["scope"] == manifest["start_url"] == "/"
    assert {"192x192","512x512"} <= {icon["sizes"] for icon in manifest["icons"] if icon["purpose"] == "any"}
    plan = json.loads(get("/mapas-offline.json"))
    urls = {f["path"]:f["integrity"] for f in plan["files"]}
    assert len(urls)==len(plan["files"])
    script = next(path for path in urls if path.startswith("/_next/static/") and path.endswith(".js"))
    for path, expected in [(script, "200"), ("/_next/static/chunks/no-existe.js", "404")]:
        status, _, policy = subprocess.check_output(["curl", "-sS", "--retry", "2", "--max-time", "25", "-o",
            os.devnull, "-w", "%{http_code} %header{cache-control}", base + path], text=True).partition(" ")
        assert status == expected and ("immutable" in policy) == (expected == "200"), (path, status, policy)
    assert {"/","/app","/entorno","/comparar/municipios","/mapa","/mapa/mexico","/mapa/cdmx/solicitudes","/comparar","/guias","/datos/ensu",
            "/mx/estado-de-mexico/chalco/alumbrado"} <= urls.keys()
    for prefix in ("/entorno", "/servicios"):
        assert prefix in urls and len([p for p in urls if p.startswith(prefix+"/")]) == 32
    shortcuts = {s["url"] for s in manifest["shortcuts"]}
    assert {"/#reportar", "/#mis-reportes"} <= shortcuts
    for shortcut in shortcuts:
        link = urlsplit(shortcut)
        assert not (link.scheme or link.netloc or link.query) and link.path in urls
        assert link.fragment in ("", "reportar", "mis-reportes")
    assert {"/previews/map/" + name for name in ("all.png", "requests.json", "inegi.json", "vialidades.json",
            "junctions.json", "openstreetmap.json")} <= urls.keys()
    assert {i["src"] for i in manifest["icons"]} <= urls.keys()
    assert {"/app-store-mx.svg","/google-play-mx.png"} <= urls.keys()
    for path in urls:
        assert path in pages or path.startswith(("/previews/","/_next/static/")) or path in {
            "/manifest.webmanifest","/miracalle.svg","/favicon.png","/apple-touch-icon.png","/calle.webp","/app-store-mx.svg","/google-play-mx.png"}
        assert "?" not in path and ".." not in path and not path.startswith(("/descargas/","/v1/","/reportes"))

    def resource(item):
        path, integrity = item
        data = get(path)
        assert "sha256-"+base64.b64encode(hashlib.sha256(data).digest()).decode()==integrity, path
        return len(data)
    with ThreadPoolExecutor(4) as pool:
        assert sum(pool.map(resource,urls.items()))==plan["bytes"]
    assert get("/mapas-sw.js") == (Path(__file__).parent / "public" / "mapas-sw.js").read_bytes()


def datasets(pages):
    def entity(page):
        return next((n.get("mainEntity") for n in page.graph if "mainEntity" in n), {})
    catalog = entity(pages["/datos"])
    assert catalog["@type"] == "DataCatalog" and len(catalog["dataset"]) == 6
    paths = set()
    for d in catalog["dataset"]:
        assert d["@type"] == "Dataset" and d["isBasedOn"] and len(d["description"]) > 50
        page = pages[urlsplit(d["url"]).path]
        assert entity(page) == d
        distribution, = d["distribution"]
        assert distribution["@type"] == "DataDownload" and distribution["encodingFormat"] == "text/csv"
        path = urlsplit(distribution["contentUrl"]).path
        assert path.startswith("/descargas/") and path in page.links and path in pages["/datos"].links
        data = get(path)
        assert data == (Path(__file__).parent / "out" / path[1:]).read_bytes()
        rows = list(csv.DictReader(io.StringIO(data.decode("utf-8-sig")), strict=True))
        assert all(r["licencia"] == d["license"] and r["url_original"] in d["isBasedOn"]
                   and r["elaboracion_miracalle"] == d["url"] for r in rows)
        if "alumbrado-agua-municipal" in path:
            verify_services(rows, pages, d["isBasedOn"])
        elif "entorno-urbano" in path:
            verify_urban(rows, pages)
        elif "ensu-servicios-2025-09" in path:
            assert len(rows)==4600
            periods={"2025-09":"2025-10-23","2025-12":"2026-01-23","2026-03":"2026-04-24",
                     "2026-06":"2026-07-24","2026-09":"2026-10-23"}
            assert {r["mes"] for r in rows}==set(periods)
            assert all(periods[r["mes"]]==r["publicacion_resultados"] and r["resultados_inegi"] in d["isBasedOn"]
                       and float(r["ic90_inf"])<=float(r["porcentaje"])<=float(r["ic90_sup"]) for r in rows)
            assert sum(r["nivel"]=="Conjunto urbano" for r in rows)==50
            assert sum(r["precision"]=="baja" for r in rows)==6
            assert sum(r["intervalo_asimetrico"]=="Sí" for r in rows)==1
            assert len({(r["mes"],r["area_urbana"],r["entidad"],r["problema"]) for r in rows})==len(rows)
        elif "zonas" in path:
            assert len(rows)==4791 and sum(int(r["solicitudes"]) for r in rows)==327663
            assert len({(r["alcaldia"],r["lat_centro"],r["lon_centro"]) for r in rows})==814
            assert all(int(r["solicitudes"])>=10 and all(float(r[k]) == round(float(r[k]),2)
                       for k in ("lat_centro","lon_centro")) for r in rows)
            assert set(rows[0])=={"desde","hasta","alcaldia","lat_centro","lon_centro","tema","solicitudes",
                                  "creacion_ficha_original","limites_inegi","fuente","url_original","licencia","elaboracion_miracalle"}
        elif "meses" in path:
            assert len(rows)==344 and sum(int(r["solicitudes"]) for r in rows)==675613
            assert sum(int(r["sin_alcaldia"]) for r in rows)==309151
        else:
            assert "ensu" in path and len(rows)==910
            assert all(float(r["ic90_inf"])<=float(r["porcentaje"])<=float(r["ic90_sup"]) for r in rows)
        paths.add(path)
    assert len(paths)==6
    return paths


def verify_services(rows, pages, sources):
    assert len({r["cvegeo"] for r in rows}) == len(rows) == 2478
    assert len({r["entidad"] for r in rows}) == 32
    assert {r["anio"] for r in rows} == {"2024"}
    assert {r["publicacion_resultados"] for r in rows} == {"2026-03-19"}
    assert all(r[k] in sources for r in rows for k in ("inventario_m2s7p1","solicitudes_m2s2p1","resultados_inegi"))
    states = {p for p in pages if p.startswith("/servicios/")}
    assert len(states) == 32 and states <= pages["/servicios"].links
    assert all("/servicios" in pages[p].links and "/datos" in pages[p].links for p in states)
    complete = []
    for r in rows:
        assert len(r["cvegeo"]) == 5 and r["cvegeo"].isdigit()
        fields = [r[k] for k in ("luminarias","en_funcionamiento","fuera_de_servicio")]
        value = r["porcentaje_fuera_de_servicio"]
        if all(fields) and int(fields[0]) > 0 and int(fields[0]) == int(fields[1])+int(fields[2]):
            assert abs(float(value) - 100*int(fields[2])/int(fields[0])) < .000001
            complete.append(r)
        else:
            assert not value
    assert len(complete) == 2209
    assert sum(int(r["luminarias"]) for r in complete) == 9576339
    assert sum(int(r["fuera_de_servicio"]) for r in complete) == 685250
    assert {r["cvegeo"] for r in rows if r["municipio_o_demarcacion"]=="San Juan Mixtepec"}=={"20208","20209"}
    for key,coverage,expected in (("alumbrado_25_",1789,1559337),("fugas_5_",1499,865865),("pipas_4_",931,1761425)):
        totals = [r for r in rows if r[key+"total"]]
        assert len(totals)==coverage and any(r[key+"total"]=="0" for r in totals)
        assert sum(int(r[key+"total"]) for r in totals)==expected
        for r in totals:
            assert r[key+"ofrecio"]=="1"
            assert int(r[key+"total"])==sum(int(r[key+s] or "0") for s in
                ("favorable","rechazada","pendiente","otro","sin_identificar","sin_especificar"))


def verify_urban(rows, pages):
    assert len(rows) == 19752
    assert {r["publicacion_original"] for r in rows} == {"2021-07-26"}
    assert all(r["desde"] == "2020-02-03" and r["hasta"] == "2020-02-14" for r in rows)
    assert len({(r["cvegeo"], r["variable_inegi"]) for r in rows}) == len(rows)
    assert len({r["cvegeo"] for r in rows}) == 2469
    assert len({r["entidad"] for r in rows}) == 32
    states = {p for p in pages if p.startswith("/entorno/")}
    assert len(states) == 32 and states <= pages["/entorno"].links
    assert all("/entorno" in pages[p].links and "/datos" in pages[p].links for p in states)
    assert {r["cvegeo"] for r in rows if not r["porcentaje_todas"]} == {"07125","08051"}
    for row in rows:
        assert len(row["cvegeo"]) == 5 and row["cvegeo"].isdigit()
        if row["cvegeo"] == "08051":
            assert row["manzanas"] == "0" and not row["clasificadas"] and not row["ninguna"]
            continue
        classified = sum(int(row[k]) for k in ("todas","solo_algunas","ninguna"))
        assert classified == int(row["clasificadas"])
        assert classified + int(row["no_aplica"]) + int(row["no_especificado"]) == int(row["manzanas"])
        if classified:
            assert abs(int(row["todas"])*100/classified - float(row["porcentaje_todas"])) < .000001
    grouped = [r for r in rows if r["variable_inegi"] == "BANQUETA_C"]
    assert len(grouped) == 2469 and sum(int(r["localidades"]) for r in grouped) == 4908
    assert [sum(int(r[k] or "0") for r in grouped) for k in
            ("manzanas","todas","solo_algunas","ninguna","no_aplica","no_especificado")] == [
                 1512867,551872,510454,420459,7683,22399]


def verify_feed(pages):
    ns = "{http://www.w3.org/2005/Atom}"
    feed = fromstring(get("/novedades.xml"))
    sitemap = fromstring(get("/sitemap-paginas.xml"))
    modified = {row.findtext("{*}loc"): row.findtext("{*}lastmod") for row in sitemap}
    assert feed.tag == ns + "feed"
    assert feed.findtext(ns + "id") == ORIGIN + "/novedades.xml"
    assert feed.find(ns + "link[@rel='self']").attrib["href"] == feed.findtext(ns + "id")
    identifiers, changes = set(), []
    for entry in feed.findall(ns + "entry"):
        link = entry.find(ns + "link[@rel='alternate']").attrib["href"]
        assert link == entry.findtext(ns + "id") and link not in identifiers
        path = urlsplit(link).path
        assert link == ORIGIN + path and path in pages and path in pages["/novedades"].links
        assert entry.findtext(ns + "title") and entry.findtext(ns + "summary")
        sources = entry.findall(ns + "link[@rel='related']")
        assert sources and all(s.attrib["href"].startswith("https://") and s.attrib["title"] for s in sources)
        published, updated = (datetime.fromisoformat(entry.findtext(ns + tag)) for tag in ("published", "updated"))
        assert published <= updated <= datetime.now(timezone.utc)
        assert modified[link] == entry.findtext(ns + "updated"), path
        identifiers.add(link)
        changes.append(updated)
    assert len(identifiers) >= 8 and changes == sorted(changes,reverse=True)
    assert changes[0] == datetime.fromisoformat(feed.findtext(ns + "updated"))
    assert modified[ORIGIN + "/novedades"] == feed.findtext(ns + "updated")
    return len(identifiers)


def verify_image(path):
    content = get(path)
    if path.endswith(".png"):
        assert content[:8] == b"\x89PNG\r\n\x1a\n", path
        assert struct.unpack(">II",content[16:24]) == (1200,630), path
    else:
        assert path == "/previews/calle.jpg" and content.startswith(b"\xff\xd8\xff"), path
    return content


if __name__ == "__main__":
    assert ORIGIN + "/sitemap.xml" in get("/robots.txt").decode()
    images = {}
    urls = paths("/sitemap.xml", images)
    assert len(urls) == len(set(urls)) >= 181 and "/reportes" not in urls
    with ThreadPoolExecutor(4) as pool:
        pages = dict(zip(urls, pool.map(check, urls)))
    assert len({p.title for p in pages.values()}) == len(pages)
    assert len({p.meta["description"] for p in pages.values()}) == len(pages)
    linked = {link for page in pages.values() for link in page.links}
    assert set(urls) <= linked, set(urls) - linked
    offline_bundle(pages)
    downloads = datasets(pages)
    entries = verify_feed(pages)
    assert linked <= set(urls) | downloads | {"/reportes","/novedades.xml"}, linked - set(urls) - downloads
    assert "noindex" in Page(get("/reportes").decode()).meta["robots"]
    assert "noindex" in Page(get("/pagina-no-disponible", 404).decode()).meta["robots"]
    previews = {urlsplit(p.meta["og:image"]).path for p in pages.values()}
    assert len(previews) == len(pages), len(previews)
    assert all(p.meta["og:image"] in images[path] for path,p in pages.items())
    assert all(get(urlsplit(link).path)[:4] == b"RIFF" for link in images["/app"] if link.endswith(".webp"))
    with ThreadPoolExecutor(3) as pool:
        assert len(set(pool.map(verify_image,previews))) == len(previews)
    assert get("/calle.webp")[:4] == b"RIFF"
    assert b"ftypavif" in get("/previews/calle-800.avif")[:24]
    state = json.loads(get("/v1/estado"))
    mode = os.getenv("MIRACALLE_REPORTS")
    assert state["accepting"] is (mode in ("enabled", "zones"))
    if mode == "zones":
        assert state["notice"] == {"mode":"zones","version":"zona-2026-12-16"}
        privacy = get("/privacidad").decode()
        assert 'data-zones="' + state["notice"]["version"] + '"' in privacy
        assert "Reportes por zona" in privacy and "Turnstile" in privacy and "Decisions" in privacy
        assert "Los envíos de reportes no están habilitados" not in privacy
        assert "Responsable del tratamiento" not in privacy
        assert "Reportar en mi zona" in get("/reportes").decode()
        assert ORIGIN + "/sitemap-reportes.xml" not in get("/robots.txt").decode()
    elif mode == "enabled":
        notice = state["notice"]
        privacy = get("/privacidad").decode()
        assert all(escape(notice[k]) in privacy for k in ("publisher", "address"))
        assert "Responsable del tratamiento" in privacy and "Decisions" in privacy
        assert ORIGIN + "/sitemap-reportes.xml" in get("/robots.txt").decode()
        assert fromstring(get("/sitemap-reportes.xml")).tag.endswith("sitemapindex")
    else:
        assert "notice" not in state
    print(base, len(pages), "indexable URLs,", entries, "Atom entries,",len(previews),"distinct previews, unique titles and descriptions, all internal links, structured data, offline resources, 6 verified CSVs, 404, report gate OK")
