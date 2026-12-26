"""Scout · ingesta de sesiones de Cabildo de Toluca y Metepec.

Lee los canales oficiales de YouTube, baja la transcripción (auto-subtítulos en
español) de cada sesión y extrae métricas deterministas: duración, puntos del
orden del día, votaciones, montos citados y temas. Emite un registro por sesión
que cumple contracts/cabildo-session.v1.schema.json.

Las cifras que aparecen en `money` son lo que se DIJO en sesión, no cifras
auditadas. Scout no afirma incumplimiento: expone la grabación con recibos
(cada dato enlaza al segundo exacto del video).

Uso:
    uv run --no-project --with youtube-transcript-api apps/ingest/cabildo.py [N]
    # N = cuántas sesiones recientes revisar por municipio (default 3); omite las ya guardadas

Depende solo de la librería stdlib + youtube-transcript-api.
"""
from __future__ import annotations

import bisect
import datetime as dt
import html
import json
import os
import re
import sys
import urllib.request

# El canal de Metepec es solo del Cabildo y sus títulos no lo dicen.
CHANNELS = {
    "Toluca": ("UCzpoUXBn-xYxlvXAg_Tc2Xw", r"sesi[oó]n.*cabildo|cabildo (abierto|juvenil)"),  # @ayuntamientodetolucamx
    "Metepec": ("UCh0EMHbQzWjo7Y83WpNxR_g", r"sesi[oó]n|cabildo"),  # @cabildometepec8408
}
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "packages", "data", "cabildo")
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0 Safari/537.36"

# Spanish ordinals -> int. Enough to read "sexagésima segunda" (62) and
# "noveno punto" (9). Composed as tens + units.
_ORD_UNITS = {
    "primer": 1, "primera": 1, "primero": 1, "segundo": 2, "segunda": 2,
    "tercer": 3, "tercera": 3, "tercero": 3, "cuarto": 4, "cuarta": 4,
    "quinto": 5, "quinta": 5, "sexto": 6, "sexta": 6, "séptimo": 7, "septimo": 7,
    "séptima": 7, "septima": 7, "octavo": 8, "octava": 8, "noveno": 9, "novena": 9,
}
_ORD_TENS = {
    "décimo": 10, "decimo": 10, "décima": 10, "decima": 10,
    "vigésimo": 20, "vigesimo": 20, "vigésima": 20, "vigesima": 20,
    "trigésimo": 30, "trigesimo": 30, "trigésima": 30, "trigesima": 30,
    "cuadragésimo": 40, "cuadragesimo": 40, "cuadragésima": 40, "cuadragesima": 40,
    "quincuagésimo": 50, "quincuagesimo": 50, "quincuagésima": 50, "quincuagesima": 50,
    "sexagésimo": 60, "sexagesimo": 60, "sexagésima": 60, "sexagesima": 60,
    "septuagésimo": 70, "septuagesimo": 70, "septuagésima": 70, "septuagesima": 70,
    "octogésimo": 80, "octogesimo": 80, "octogésima": 80, "octogesima": 80,
    "nonagésimo": 90, "nonagesimo": 90, "nonagésima": 90, "nonagesima": 90,
}
_MONTHS = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6,
    "julio": 7, "agosto": 8, "septiembre": 9, "octubre": 10, "noviembre": 11,
    "diciembre": 12,
}
_TOPIC_WORDS = [
    "presupuesto", "ingresos", "egresos", "predial", "obra", "dictamen",
    "comisión", "convenio", "licitación", "contrato", "agua", "seguridad",
    "reglamento", "cuenta pública", "transparencia", "tarifa", "deuda",
    "feria", "festival", "laboral",
]

_DATE = re.compile(rf"(\d{{1,2}})\s+de\s+({'|'.join(_MONTHS)})\s+del?\s+(?:año\s+)?(\d{{4}})")
_TODAY = re.compile(r"\b(?:hoy|siendo\s+las)\b[^.]{0,40}?\b" + _DATE.pattern)
_VOTE = re.compile(r"aprobad[oa]\s+por\s+(unanimidad|mayor[ií]a)|se\s+desecha|queda\s+desechad", re.I)
_NUM = r"\d+(?:[.,]\d+)*"
_UNIT = r"(?:mil(?:l[oó]n(?:es)?)?\b)"
_AMOUNT = rf"{_NUM}(?:\s+(?:{_UNIT}|{_NUM}(?=\s+{_UNIT})))*"
_MONEY = re.compile(rf"\$\s?{_AMOUNT}(?:\s+(?:de\s+)?pesos)?|\b{_AMOUNT}\s+(?:de\s+)?pesos", re.I)


def _local(published: str) -> str:
    """The feed is in UTC; central Mexico is UTC-6 all year."""
    return (dt.datetime.fromisoformat(published) - dt.timedelta(hours=6)).date().isoformat()


def _get(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "es-MX,es;q=0.9"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def list_sessions(town: str) -> list[dict]:
    """Recent uploads from the town's channel RSS feed that look like cabildo sessions."""
    channel_id, wanted = CHANNELS[town]
    xml = _get(f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}").decode("utf-8", "ignore")
    out = []
    # Lo que va antes de la primera entrada es del canal, con su propia fecha.
    for entry in xml.split("<entry>")[1:]:
        vid, title, pub = (html.unescape(re.search(rf"<{tag}>([^<]+)", entry)[1]) for tag in ("yt:videoId", "media:title", "published"))
        if re.search(wanted, title, re.I):
            out.append({"videoId": vid, "municipio": town, "title": title, "published": _local(pub)})
    return out


def fetch_transcript(video_id: str) -> list[dict]:
    """[{start, text}] from the Spanish auto-caption track."""
    from youtube_transcript_api import YouTubeTranscriptApi

    tl = YouTubeTranscriptApi().list(video_id)
    tr = tl.find_transcript(["es"]).fetch()
    data = tr.to_raw_data() if hasattr(tr, "to_raw_data") else list(tr)
    return [{"start": float(d["start"]), "text": d["text"]} for d in data]


def _ordinal(words: list[str]) -> int | None:
    """'sexagésima segunda' -> 62, 'noveno' -> 9, 'décima cuarta' -> 14."""
    total = 0
    hit = False
    for w in words:
        w = w.lower().strip(".,")
        if w in _ORD_TENS:
            total += _ORD_TENS[w]
            hit = True
        elif w in _ORD_UNITS:
            total += _ORD_UNITS[w]
            hit = True
    return total if hit else None


def extract(session: dict, segs: list[dict]) -> dict:
    text = " ".join(s["text"] for s in segs)
    low = text.lower()
    dur = round(segs[-1]["start"] / 60, 1) if segs else 0.0

    # session type + number from the title or opening line
    title_low = session["title"].lower()
    kinds = (("extraordinaria", "extraordinari"), ("abierta", "abiert"), ("solemne", "solemne"), ("ordinaria", "ordinari"))
    stype = next((k for where in (title_low, low[:400]) for k, stem in kinds if stem in where), "otra")
    m = re.search(r"([\wáéíóú]+(?:\s+[\wáéíóú]+)?)\s+sesi[oó]n\s+(?:ordinaria|extraordinaria|solemne|de cabildo|abierto)", session["title"], re.I)
    snum = _ordinal(m.group(1).split()) if m else None

    # agenda points: the closing line names "el Nº punto ... corresponde a la clausura"
    agenda = None
    mc = re.search(r"(?:el\s+)?([\wáéíóú]+)\s+punto\s+del\s+orden\s+del\s+d[ií]a\s+corresponde\s+a\s+la\s+clausura", low)
    if mc:
        agenda = _ordinal([mc.group(1)])

    # The latest full date spoken in the two weeks before publication: first those said as today's, then any.
    published = session["published"]
    earliest = (dt.date.fromisoformat(published) - dt.timedelta(days=14)).isoformat()
    spoken = ([f"{y}-{_MONTHS[m]:02d}-{int(d):02d}" for d, m, y in kind.findall(low)] for kind in (_TODAY, _DATE))
    date = next((max(near) for days in spoken if (near := [d for d in days if earliest <= d <= published])), published)

    # Auto-captions cut phrases anywhere: match on the joined text, then map back to the second.
    starts, pos = [], 0
    for seg in segs:
        starts.append(pos)
        pos += len(seg["text"]) + 1

    def at(m):
        return int(segs[bisect.bisect_right(starts, m.start()) - 1]["start"])

    def around(m):
        return text[text.rfind(" ", 0, max(1, m.start() - 100)) + 1:m.end() + 100].rsplit(" ", 1)[0].strip()

    votes = [{"t": at(m), "outcome": {"u": "unanimidad", "m": "mayoria"}.get((m[1] or "")[:1].lower(), "desechado"),
              "context": around(m)} for m in _VOTE.finditer(text)]
    money = [{"t": at(m), "raw": re.sub(r"\s+", " ", m[0]).strip(), "context": around(m)} for m in _MONEY.finditer(text)]

    topics = {}
    for w in _TOPIC_WORDS:
        n = len(re.findall(re.escape(w), low))
        if n:
            topics[w] = n

    return {
        "schema": "cabildo-session.v1",
        "videoId": session["videoId"],
        "sourceUrl": f"https://www.youtube.com/watch?v={session['videoId']}",
        "municipio": session["municipio"],
        "title": session["title"],
        "type": stype,
        "sessionNumber": snum,
        "date": date,
        "durationMin": dur,
        "agendaPoints": agenda,
        "votes": votes,
        "money": money,
        "topics": topics,
        "transcriptChars": len(text),
        "fetchedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "provenance": "youtube auto-caption (es), fetched via youtube-transcript-api",
    }


def repeated(session: dict, saved: list[dict]) -> bool:
    """Metepec sube a veces la misma sesión en varios videos. Un título genérico puede volver meses después."""
    return any((s["municipio"], s["title"]) == (session["municipio"], session["title"])
               and abs(dt.date.fromisoformat(session["published"]) - dt.date.fromisoformat(s["date"])).days <= 14 for s in saved)


def main(limit: int = 3) -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    sessions = [s for town in CHANNELS for s in list_sessions(town)[:limit]]
    print(f"cabildo sessions found: {len(sessions)}")
    saved = [json.load(open(os.path.join(OUT_DIR, name), encoding="utf-8")) for name in os.listdir(OUT_DIR)]
    for s in sessions:
        path = os.path.join(OUT_DIR, f"{s['videoId']}.json")
        if os.path.exists(path) or repeated(s, saved):
            continue
        try:
            segs = fetch_transcript(s["videoId"])
        except Exception as e:  # no captions yet, rate-limit, etc.
            print(f"  skip {s['videoId']} ({s['title'][:40]}): {e}")
            continue
        rec = extract(s, segs)
        json.dump(rec, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        saved.append(rec)
        print(f"  {rec['date']} · {rec['type']} #{rec['sessionNumber']} · "
              f"{rec['durationMin']}min · {len(rec['votes'])} votos · "
              f"{len(rec['money'])} montos -> {os.path.basename(path)}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 3)
