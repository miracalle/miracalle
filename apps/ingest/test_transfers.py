from transfers import PERSON, build, latest


def row(n, contract, supplier="OBRAS DEL VALLE, S.A. DE C.V.", tax="MME850101CZ7", amount="1000.5"):
    return {"RFC_CONVOCANTE": tax, "MONTO": amount, "FECHA_FIRMA": "2025-07-07", "CONTRATISTA": supplier, "NUMERO_CONTRATO": contract,
            "ID_CONTRATO_ADMINISTRACION": n, "CONTRATO": "¿Obra¿  de prueba", "MODALIDAD_CONTRATACION": "Adjudicación Directa",
            "FECHA_CONCLUSION_CONTRATO": "2025-09-07", "TIPO_OBRA": "Obra"}


link = lambda name: f"/work/a/{name}.zip"
assert latest([link("ef2022"), link("ef2026_1T"), link("ef2026_3T"), link("ef2025_4T"), link("ef2025")]) == [link("ef2025"), link("ef2026_3T")]

found = build([row("1", "MM/1-2025"), row("2", "MM/1 2025"), row("3", "MM/2-2025", "Ana Pérez López"), row("4", "X", tax="OTRO")], "metepec")
assert [c["id"] for c in found] == ["T-2", "T-3"]
assert found[0]["supplier"] == "OBRAS DEL VALLE, S.A. DE C.V." and found[1]["supplier"] == PERSON
assert found[0]["title"] == "Obra de prueba" and found[0]["work"]
print("ok")
