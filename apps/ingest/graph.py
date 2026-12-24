"""Une el grafo curado con los contratos y genera la página en .tmp/scout/index.html."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "packages/data/toluca"
OUT = ROOT / ".tmp/scout/index.html"
TYPES = {"persona", "empresa", "institucion", "grupo"}
CATS = {"familia", "politica", "trabajo", "dinero", "contrato", "conflicto"}
STATUS = {"oficial", "prensa", "alegacion", "inferencia"}


def check(graph):
    """Ninguna relación sin fuente; toda sospecha lleva su salvedad o su cita."""
    ids = [n["id"] for n in graph["nodes"]]
    assert len(ids) == len(set(ids)), "nodo repetido"
    assert all(n["type"] in TYPES for n in graph["nodes"])
    for e in graph["edges"]:
        tag = f"{e['a']} → {e['b']}"
        assert e["a"] in ids and e["b"] in ids and e["a"] != e["b"], f"{tag}: nodo inexistente"
        assert e["cat"] in CATS and e["status"] in STATUS, f"{tag}: clasificación"
        assert e["url"].startswith("https://") and e["source"], f"{tag}: sin fuente"
        assert e["cat"] != "familia" or e.get("quote"), f"{tag}: parentesco sin cita"
        assert e["status"] not in {"alegacion", "inferencia"} or e.get("note") or e.get("quote"), f"{tag}: sin salvedad"


def merge(graph, data):
    nodes, edges = list(graph["nodes"]), list(graph["edges"])
    for rfc, s in data["suppliers"].items():
        nodes.append({"id": rfc, "type": "empresa", "name": s["name"], "role": f"RFC {rfc}",
                      "registered": s["registered"], "sat69b": s["sat69b"], "total": s["total"], "others": s["others"]})
    for c in data["contracts"]:
        edges.append({"a": c["buyer"], "b": c["rfc"], "rel": c["title"].capitalize(), "cat": "contrato", "status": "oficial",
                      "url": c["url"], "source": "Compras MX", "date": c["award"], "amount": c["amount"],
                      "procedure": c["procedure"].capitalize(), "number": c["number"]})
    return {"updated": graph["updated"], "nodes": nodes, "edges": edges}


if __name__ == "__main__":
    graph = json.loads((DATA / "graph.json").read_text(encoding="utf-8"))
    full = merge(graph, json.loads((DATA / "contracts.json").read_text(encoding="utf-8")))
    check(full)
    page = Path(__file__).with_name("graph.html").read_text(encoding="utf-8")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(page.replace("/*DATA*/null", json.dumps(full, ensure_ascii=False).replace("<", "\\u003c")), encoding="utf-8")
    print(len(full["nodes"]), "nodos,", len(full["edges"]), "relaciones")
