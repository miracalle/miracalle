import csv
import tempfile
from pathlib import Path

from contracts import DATES, build, day, read, registered

assert registered("SEC2404053K8") == "2024-04-05"
assert registered("CIC9511221SA") == "1995-11-22"
assert registered("XAXX010101000") is None
assert day("2026-08-27 00:00:00") == day("27/08/2026") == "2026-08-27"

HEAD = ["Institución", "Tipo Procedimiento", "Fecha de fallo", "Código del contrato", "Núm. del contrato", "Título del contrato",
        "Estatus DRC", "Importe DRC", "Moneda", "Estatus Contrato", "Moneda", "rfc", "Proveedor o contratista", "Dirección del anuncio",
        "Estratificación", *DATES.values(), "Clave de la UC"]
row = lambda who, code, rfc, name, unit="815106987": [who, "LICITACIÓN", "2026-08-27", code, "N", "OBRA, ETAPA 1", "PUBLICADO", "10.5", "MXN", "", "", rfc, name, "u",
                                 "MICRO", "", "28/08/2026", "2026-12-31", "", "", "", unit]
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "x.csv"
    with open(path, "w", encoding="cp1252", newline="") as f:
        csv.writer(f).writerows([HEAD, row("TOLUCA", "1", "SEC2404053K8", "ARPLEX"), row("AGUA Y SANEAMIENTO DE TOLUCA", "2", "SEC2404053K8", "ARPLEX"),
                                 row("UNIVERSIDAD ESTATAL DEL VALLE DE TOLUCA", "3", "SEC2404053K8", "ARPLEX"),
                                 row("METEPEC", "4", "SEC2404053K8", "ARPLEX", "815054987"), row("METEPEC", "5", "SEC2404053K8", "ARPLEX", "813035974")])
    out, metepec = (build(read(path), {"SEC2404053K8": "Presunto"}, town) for town in ("toluca", "metepec"))
s = out["suppliers"]["SEC2404053K8"]
assert len(out["contracts"]) == 2 and out["contracts"][0]["currency"] == "MXN"
assert out["contracts"][0]["start"] == "2026-08-28" and out["contracts"][0]["signed"] is None
assert s["total"] == 21 and s["sat69b"] == "Presunto"
assert s["others"] == {"UNIVERSIDAD ESTATAL DEL VALLE DE TOLUCA": 1, "METEPEC": 2}
assert [c["id"] for c in metepec["contracts"]] == ["4"], "Metepec, Hidalgo, no es el del Estado de México"
print("ok")
