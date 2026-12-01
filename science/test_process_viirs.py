import unittest
from datetime import datetime, timezone
from process_viirs import granule, select_pair

def row(product, start="0628000", end="0630000", created="20261201070000000000"):
    return {"Key":f"{product}_j01_d20261201_t{start}_e{end}_b47000_c{created}_oebu_ops.h5","Size":100}

class PairingTests(unittest.TestCase):
    def setUp(self):
        self.when = datetime(2026,12,1,6,29,tzinfo=timezone.utc)
    def test_match_despite_different_creation_times(self):
        b,g = row("SVI01"),row("GITCO",created="20261201070100000000")
        self.assertEqual(select_pair([b],[g],self.when),(b,g))
    def test_mismatched_window_rejected(self):
        with self.assertRaises(ValueError):
            select_pair([row("SVI01")],[row("GITCO",start="0629000")],self.when)
    def test_no_nearby_guess(self):
        with self.assertRaises(ValueError):
            select_pair([row("SVI01",start="0600000",end="0602000")],[row("GITCO",start="0600000",end="0602000")],self.when)
    def test_wrong_satellite_rejected(self):
        self.assertIsNone(granule(row("SVI01")["Key"].replace("_j01_","_npp_")))
    def test_latest_creation_selected(self):
        b=row("SVI01",created="20261201070100000000")
        self.assertEqual(select_pair([row("SVI01"),b],[row("GITCO")],self.when)[0],b)

if __name__ == "__main__":
    unittest.main()
