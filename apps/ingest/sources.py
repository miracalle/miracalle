"""Check public source pages locally. Never overwrite a reviewed citation or dataset."""
import hashlib
import json
import os
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
REFERENCES = ROOT / "packages/contracts/references.json"
LOGS = ROOT / ".tmp/sources"
ALLOWED = {"www.inegi.org.mx", "open-meteo.com", "www.monterrey.gob.mx",
           "www2.toluca.gob.mx", "dgop.toluca.gob.mx", "reporta.guadalajara.gob.mx",
           "datosabiertos.chalco.gob.mx", "www.atencionciudadana.cdmx.gob.mx",
           "datos.cdmx.gob.mx", "www.jefaturadegobierno.cdmx.gob.mx", "segiagua.cdmx.gob.mx"}
REDIRECTS = {"https://www.atencionciudadana.cdmx.gob.mx/": "https://311locatel.cdmx.gob.mx/"}


def targets():
    refs = json.loads(REFERENCES.read_text(encoding="utf-8"))
    selected = {key: ref for key, ref in refs.items() if ref.get("crawl") is True}
    for ref in selected.values():
        url = urlsplit(ref["url"])
        if url.scheme != "https" or url.netloc not in ALLOWED or url.fragment or url.query:
            raise ValueError("Confirmar el dominio y la URL oficial antes de consultar")
    return selected


def check_entry(ref, result):
    url = ref["url"]
    record = {k: ref[k] for k in ("url", "title", "publisher", "edition", "published", "created", "updated") if k in ref}
    data = result.get("data") or {}
    meta = data.get("metadata") or {}
    status = meta.get("statusCode")
    final = meta.get("url")
    if isinstance(status, int):
        record["http"] = status
    if result.get("success") is not True or data.get("source") != "local":
        return dict(record, result="no-local-result")
    if status != 200:
        return dict(record, result="http-error")
    if meta.get("sourceURL") != url or not final or final not in {url, REDIRECTS.get(url)}:
        return dict(record, result="check-url")
    text = (data.get("markdown") or "").strip()
    if len(text) < 100 or re.search(r"just a moment|attention required|acceso prohibido|access denied", text[:200], re.I):
        return dict(record, result="insufficient-content")
    record.update(resolvedUrl=final, sha256=hashlib.sha256(text.encode()).hexdigest())
    for tag in ("publishedTime", "modifiedTime"):
        value = meta.get(tag)
        if isinstance(value, str) and re.fullmatch(r"\d{4}-\d\d-\d\d(?:T[0-9:+.Z-]+)?", value):
            record["observed" + tag[0].upper() + tag[1:]] = value
    return dict(record, result="read")


def fetch(refs, render=False):
    urls = [r["url"] for r in refs.values()]
    command = ["firecrawl-local", "scrape", "--public-only", "--browser", "always" if render else "never",
               "--timeout", "40000" if render else "23000", "-c", "1" if render else "2", "-f", "markdown", *urls]
    run = subprocess.run(command, capture_output=True, timeout=42*len(urls)+15,
                         env={**os.environ, "FIRECRAWL_CLOUD": "off"})
    if not run.stdout:
        raise RuntimeError("Firecrawl Local no devolvió resultados")
    results = json.loads(run.stdout)
    found = {}
    for item in results if isinstance(results, list) else [results]:
        source = ((item.get("data") or {}).get("metadata") or {}).get("sourceURL")
        if source in urls:
            if source in found:
                raise ValueError("Respuesta duplicada de Firecrawl")
            found[source] = item
    return {key: check_entry(ref, found.get(ref["url"], {})) for key, ref in refs.items()}


def crawl(refs):
    entries = fetch(refs)
    for key in ("tables", "governmentRelease"):
        if key in entries and entries[key]["result"] == "insufficient-content":
            rendered = fetch({key: refs[key]}, render=True)
            entries[key] = dict(rendered[key], browser=True)
    return entries


def main():
    entries = crawl(targets())
    now = datetime.now(timezone.utc)
    LOGS.mkdir(parents=True, exist_ok=True)
    previous = {}
    for log in sorted(LOGS.glob("*.json"), reverse=True):
        for name, record in json.loads(log.read_text())["entries"].items():
            if record.get("result") == "read":
                previous.setdefault(name, record)
        if set(entries) <= set(previous):
            break
    for name, current in entries.items():
        old = previous.get(name, {})
        if "sha256" in current and old:
            current["changed"] = (old.get("url"),old.get("sha256")) != (current["url"],current["sha256"])
        print(name, current["result"], current.get("http","-"), "revisar cambios" if current.get("changed") else "")
    report = {"checkedAt": now.isoformat(), "entries": entries}
    with (LOGS / (now.strftime("%Y%m%dT%H%M%S%fZ")+".json")).open("x",encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
        f.write("\n")
    if any(row["result"] != "read" for row in entries.values()):
        raise SystemExit("Cobertura parcial. El catálogo conserva los datos y fechas verificados.")


if __name__ == "__main__":
    main()
