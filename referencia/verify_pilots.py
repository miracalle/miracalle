"""Check the packaged, public pilot data with Python 3.11+ and no network."""
import csv
import hashlib
import json
from collections import Counter
from datetime import date, timedelta
from decimal import Decimal
from math import isclose
from pathlib import Path
from statistics import correlation

root = Path(__file__).parent


def read_csv(name):
    with (root / name).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


works = read_csv("toluca-pavimentacion-2024.csv")
assert len(works) == len({r["folio_srft"] for r in works}) == 66
assert all(r["estado_actual"] == "Por verificar" and r["avance_reportado_pct"] == "100" for r in works)
assert Counter(r["material"] for r in works) == {"Asfalto": 60, "Concreto hidráulico": 5, "Piedra": 1}
unknown = {r["folio_srft"] for r in works if not r["zona_normalizada"]}
offset = {r["folio_srft"] for r in works if r["hasta"].startswith("Cadenamiento")}
assert (len(unknown), len(offset), len(unknown | offset)) == (9, 11, 20)
for kind, paid, target in [("Construcción", "106576970.75", 92868), ("Rehabilitación", "101011347.98", 138395)]:
    group = [r for r in works if r["intervencion"] == kind]
    assert len(group) == 33
    assert sum(Decimal(r["pagado_reportado_mxn"]) for r in group) == Decimal(paid)
    assert sum(Decimal(r["meta_m2"]) for r in group) == target

months = read_csv("monterrey-lluvia-baches-2019.csv")
assert [r["mes"] for r in months] == [f"2019-{m:02d}" for m in range(1, 10)]
counts = [int(r["avisos_civix"]) for r in months]
assert counts == [444, 292, 439, 373, 461, 204, 201, 153, 316] and sum(counts) == 2883
rates = [n / int(row["dias"]) for n, row in zip(counts, months, strict=True)]
assert all(isclose(float(r["avisos_por_dia"]), v, abs_tol=0.0000005) for r, v in zip(months, rates, strict=True))
raw = (root / "monterrey-precipitacion-2019.json").read_bytes()
assert hashlib.sha256(raw).hexdigest() == "3c11768666f6d0ff9f084bf75261779a9a844289054f7c539ceded23ee1b5b25"
points = json.loads(raw, parse_float=Decimal)
dates = [(date(2019, 1, 1) + timedelta(days=i)).isoformat() for i in range(273)]
assert len(points) == 5
assert all(p["daily"]["time"] == dates and p["timezone"] == "America/Monterrey" for p in points)
for model, field, expected in [
    ("ecmwf_ifs", "precipitacion_ifs_mm", [0.02, -0.67]),
    ("era5", "precipitacion_era5_mm", [0.15, -0.42]),
]:
    key = "precipitation_sum_" + model
    rain = []
    for p in points:
        assert p["daily_units"][key] == "mm" and len(p["daily"][key]) == len(dates)
        assert all(value is not None and value >= 0 for value in p["daily"][key])
    for row in months:
        indices = [i for i, d in enumerate(dates) if d.startswith(row["mes"])]
        assert len(indices) == int(row["dias"])
        mm = sum(p["daily"][key][i] for p in points for i in indices) / Decimal(len(points))
        assert mm == Decimal(row[field])
        rain.append(float(mm))
    result = [round(correlation(rates, rain), 2), round(correlation(rates[1:], rain[:-1]), 2)]
    assert result == expected
    print(model, result)
print("PASS · 66 obras, 9 meses, 5 puntos, 273 días por modelo y punto, 4 correlaciones")
