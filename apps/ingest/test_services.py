import unittest

from services import STOCK, complete, keyed, report


class CensusTests(unittest.TestCase):
    def source(self, *counts, status="1", section="1"):
        return report(dict(zip(STOCK,counts,strict=True), rnsnni1=status),section,STOCK)

    def test_only_working_and_broken_cannot_infer_a_missing_field(self):
        self.assertTrue(complete(self.source("100","100","0","0","")))
        self.assertFalse(complete(self.source("100","100","NSS","0","")))
        self.assertFalse(complete(self.source("100","90","0","3","7")))
        self.assertFalse(complete(self.source("0","0","0","0","")))

    def test_count_omissions_are_not_zero(self):
        for indicator,status,section in [("NA","0","1"),("NA","2","1"),("NSS","1","1"),
                                         ("NSS","97","2"),("ND","98","98")]:
            result = self.source(*([indicator]*4+[""]),status=status,section=section)
            self.assertEqual(result,{"status":int(status),"counts":[None]*5})
            self.assertFalse(complete(result))
        self.assertEqual(self.source("20","0","20","0","")["counts"][1],0)

    def test_inconsistent_rows_fail_before_publication(self):
        for data in [("5","6","0","0",""), ("NP","1","0","0",""),
                     ("NSS","1","0","0",""), ("15","15","0","-1","")]:
            with self.assertRaises(ValueError):
                self.source(*data)
        with self.assertRaises(ValueError):
            self.source("7","7","0","0","",section="2")
        town = dict(cvegeo="09007", cve_ent="09", cve_mun="007")
        with self.assertRaises(ValueError):
            keyed([town, town])
        with self.assertRaises(ValueError):
            keyed([town], {"09007","09008"})
        with self.assertRaises(ValueError):
            keyed([{**town,"cvegeo":"9007"}])


if __name__ == "__main__":
    unittest.main()
