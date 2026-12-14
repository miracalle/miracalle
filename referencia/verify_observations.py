"""Run locally with Python 3.11+ and SQLite 3.37+. The administration examples are fictional."""
import csv
import sqlite3
from datetime import datetime
from pathlib import Path
from statistics import correlation
from zoneinfo import ZoneInfo

root = Path(__file__).parent
db = sqlite3.connect(":memory:")
sql = db.execute
for name in ("model.sql", "observations.sql"):
    db.executescript((root / name).read_text())

with (root / "monterrey-lluvia-baches-2019.csv").open(encoding="utf-8-sig") as f:
    months = list(csv.DictReader(f))
assert len(months) == 9
sql("INSERT INTO observation_place VALUES (1,'metro','study','mty','2019','Monterrey y zona metropolitana','America/Monterrey')")
sql("INSERT INTO data_source VALUES (1,'Civix vía Milenio','publication',?,'2019-10-22')", (months[0]['fuente_avisos'],))
for key, model in [(2,'IFS'), (3,'ERA5')]:
    sql("INSERT INTO data_source VALUES (?,?,'model',?,?)", (key,model,months[0]['fuente_meteorologica'],model))
sql("INSERT INTO measure VALUES ('notices','Pothole notices on Civix per calendar month','notices')")
sql("INSERT INTO measure VALUES ('precip','Mean of monthly precipitation totals at five sample points','mm')")
insert = """INSERT INTO observation
    (source_id,source_record,place_id,measure_code,start_at,end_at,recorded_at,value,authority_id)
    VALUES (?,?,?,?,?,?,unixepoch(),?,?)"""
zone = ZoneInfo('America/Monterrey')
for m,row in enumerate(months,1):
    start,end = (int(datetime(2019,i,1,tzinfo=zone).timestamp()) for i in (m,m+1))
    assert row["mes"] == f"2019-{m:02}"
    for source,metric,col in [(1,'notices','avisos_civix'),(2,'precip','precipitacion_ifs_mm'),(3,'precip','precipitacion_era5_mm')]:
        sql(insert,(source,row['mes'],1,metric,start,end,float(row[col]),None))

for source,expected in [(2,0.02),(3,0.15)]:
    pairs = sql("""SELECT r.value,p.value FROM observation r JOIN observation p
        USING(place_id,start_at,end_at)
        WHERE r.source_id=1 AND r.measure_code='notices' AND p.measure_code='precip'
          AND p.source_id=? ORDER BY r.start_at""",(source,)).fetchall()
    assert len(pairs)==9 and sum(n for n,_ in pairs)==2883
    rates = [n/int(row["dias"]) for (n,_),row in zip(pairs,months,strict=True)]
    assert round(correlation(rates,[p for _,p in pairs]),2)==expected
assert not sql("SELECT * FROM observation_period").fetchall()

sql("INSERT INTO data_source VALUES (4,'Fictional test','other','fixture','1')")
sql("INSERT INTO authority VALUES (1,'Fixture','Example')")
sql("INSERT INTO observation_place VALUES (2,'municipality','fixture','demo','1','Fixture','UTC')")
sql("INSERT INTO measure VALUES ('defects','Defects found during inspection','defects')")
sql("INSERT INTO administration_period VALUES (1,1,2,'A',1,20,4),(2,1,2,'B',20,40,4)")
sql("INSERT INTO affiliation VALUES (1,'election','A',4),(1,'election','B',4),(1,'in_office','A',4)")
for name,place,start,end in [('zero',2,10,20),('transition',2,19,21),('next',2,20,30),('different place',1,10,20)]:
    sql(insert,(4,name,place,'defects',start,end,0,1))
matches = """SELECT o.source_record,p.period_id,o.value FROM observation_period p
             JOIN observation o ON o.id=p.observation_id ORDER BY p.period_id"""
assert sql(matches).fetchall()==[('zero',1,0),('next',2,0)]
sql("INSERT INTO administration_period VALUES (3,1,2,'conflicting source',11,12,4)")
assert sql(matches).fetchall()==[('next',2,0)]
assert not sql("PRAGMA foreign_key_check").fetchall()
print("PASS · 27 monthly observations, two weather models, measured zero, coalition, handover, geography and conflicting periods")
