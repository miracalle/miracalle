import copy
import json

from graph import DATA, check, merge

graph = merge(*(json.loads((DATA / f).read_text(encoding="utf-8")) for f in ("graph.json", "contracts.json")))
check(graph)
kin = next(i for i, e in enumerate(graph["edges"]) if e["cat"] == "familia")
for field, bad in (("url", ""), ("quote", ""), ("b", "nadie")):
    broken = copy.deepcopy(graph)
    broken["edges"][kin][field] = bad
    try:
        check(broken)
    except AssertionError:
        continue
    raise SystemExit(f"aceptó una relación con {field} inválido")
print("ok")
