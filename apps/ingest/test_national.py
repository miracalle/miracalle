"""Señales por municipio y publicación tardía con filas de prueba."""
from national import publication, signals

base = {"title": "Obra", "amount": 499_000.0, "way": "directa", "work": True, "award": "2026-03-02", "start": "2026-03-03", "end": "2026-04-30",
        "signed": "2026-04-03", "extended": None, "published": "2026-05-02", "capped": True}
found = signals([
    base,
    {**base, "amount": 499_000.01, "signed": "2026-04-02", "published": "2026-05-01"},
    {**base, "award": "2025-12-10", "way": "licitacion", "extended": "2026-06-30", "signed": None},
    {**base, "work": False, "way": "invitacion", "published": "2026-04-01"},
])
assert {k: found[k] for k in ("works", "licitacion", "invitacion", "directa", "signed", "late", "closed", "december", "near", "after")} == {
    "works": 3, "licitacion": 1, "invitacion": 1, "directa": 2, "signed": 2, "late": 1, "closed": 1, "december": 1, "near": 1, "after": 1}, found

row = {"Fecha de publicación": "02/05/2026", "Fecha de inicio del contrato": "01/04/2026", "Fecha de fin del contrato": "30/04/2026", "Fecha fin último conv": "",
       "Tipo Procedimiento": "ADJUDICACIÓN DIRECTA", "Tipo de contratación": "OBRA PÚBLICA", "Moneda": "MXN", "Importe DRC": "1000000", "Institución": "MUNICIPIO"}
got = publication([row, {**row, "Fecha de publicación": "01/05/2026"}, {**row, "Fecha fin último conv": "01/06/2026"}, {**row, "Moneda": "USD"}])
assert (got["contracts"], got["late"], got["lateAmount"], got["short"], got["direct"]["late"], got["works"]) == (3, 1, 1_000_000, 1, 1, 4), got
print("ok")
