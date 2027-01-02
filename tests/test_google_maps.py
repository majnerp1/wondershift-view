"""Google 2D má pevný endpoint a nepovoluje obrazový export."""
import unittest
from test_archive_identity import Archive
from view_test.map_sources import validate_maps

class GoogleMapsTest(unittest.TestCase):
    def test_google2d(self):
        row={"name":"Test","type":"google2d","google_mode":"terrain","api_key":"test-key","url":"https://example.invalid","use_to_export":True}
        result=validate_maps([row])[0]
        self.assertEqual(result["google_mode"],"terrain")
        self.assertEqual(result["url"],"")
        self.assertEqual(result["attribution"],"Google Maps")
        self.assertFalse(result["use_to_export"])
        for bad in ({"google_mode":"streetview"},{"api_key":""}):
            with self.assertRaises(ValueError):validate_maps([{**row,**bad}])
        self.assertFalse(validate_maps([{"name":"Test","type":"google","use_to_export":True}])[0]["use_to_export"])
