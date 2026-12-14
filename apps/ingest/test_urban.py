import unittest
from copy import deepcopy
from urban import aggregate, combine, directory, FIELDS, area, empty

HEADER = ["ID_MZA", "ENT", "MUN", "LOC", "PERSONAS", "VIVPARHAB", *FIELDS]
TOWNS = {"07001": "Uno", "07002": "Dos"}
PLACES = {"070010001": "Localidad", "070010002": "Villa"}
ROW = ["555070000002448670", "07", "001", "0001", "99", "15", *["1"]*8]


def sample(code="1", number=1, place="0001"):
    return [f"{number:018}", "07", "001", place, "99", "12", *[code]*8]


class UrbanTests(unittest.TestCase):
    def build(self, *rows):
        return aggregate(iter([HEADER, *rows]), TOWNS, PLACES)

    def test_classifications_kept_separate(self):
        result, found = self.build(*(sample(c, i) for i, c in enumerate("12389")), sample("2", 6, "0002"))
        self.assertEqual(len(found["07001"]), 2)
        self.assertEqual(result["07001"], [[1, 2, 1, 1, 1]]*8)
        self.assertEqual(result["07002"], empty())
        self.assertEqual(combine(result.values()), result["07001"])
        self.assertEqual(area("01", "Ejemplo", result["07001"], 2)["blocks"], 6)

    def test_other_columns_have_no_effect_and_invalid_rows_stop_export(self):
        row = deepcopy(ROW)
        row[4:6] = ["*","*"]
        self.assertEqual(self.build(ROW), self.build(row))
        for invalid in [[row,row], [row[:-1]], [sample("0")], [sample("")],
                        [sample("4")], [sample("1", 1, "0003")], [["", *row[1:]]]]:
            with self.assertRaises(ValueError):
                self.build(*invalid)
        with self.assertRaises(ValueError):
            aggregate(iter([HEADER + [HEADER[-1]]]), TOWNS, PLACES)

    def test_municipal_names_come_from_the_original_directory(self):
        data = [["ENTIDAD","NOM_ENT","MUN","NOM_MUN","LOC","NOM_LOC"],
                ["07","Chiapas","000","Total","0000","Total"],
                ["07","Chiapas","001","Uno","0000","Total"],
                ["07","Chiapas","001","Uno","0001","Localidad"],
                ["07","Chiapas","001","Uno","9999","Localidades de dos viviendas"]]
        self.assertEqual(directory(iter(data)), ({"07":"Chiapas"}, {"07001":"Uno"}, {"070010001":"Localidad"}))
        with self.assertRaises(ValueError):
            directory(iter(data + [data[2]]))


if __name__ == "__main__":
    unittest.main()
