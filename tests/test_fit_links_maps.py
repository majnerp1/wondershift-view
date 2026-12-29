"""Nezávislá data FIT (binární definice, skutečný dekodér), propojení a mapy."""
import tempfile, struct, gzip, unittest
from datetime import timezone
from pathlib import Path
from test_archive_identity import read_ride, Archive
from view_test.record_links import combine,validate_links
from view_test.map_sources import validate_maps

def fit_bytes():
    from fitdecode.utils import compute_crc
    # FIT record message 20: timestamp, lat, lon, alt, speed, heart rate.
    fields=[(253,4,0x86),(0,4,0x85),(1,4,0x85),(2,2,0x84),(6,2,0x84),(3,1,0x02)]
    data=bytes([0x40,0,0])+struct.pack("<H",20)+bytes([len(fields)])+b"".join(bytes(f) for f in fields)
    for i in range(3):
        data+=b"\x00"+struct.pack("<IiiHHB",1150000000+i,int(50/180*2**31),int((14+i*.0001)/180*2**31),3500,2000,110+i)
    header=struct.pack("<BBHI4s",12,0x20,2000,len(data),b".FIT")
    return header+data+struct.pack("<H",compute_crc(header+data))

class NewFeatures(unittest.TestCase):
    def test_fit(self):
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory)/"track.fit";p.write_bytes(fit_bytes())
            d=read_ride(p,timezone.utc,detail=True)
            self.assertAlmostEqual(d["route_points"][0][0],14,places=5)
            self.assertAlmostEqual(d["route_points"][0][1],50,places=5)
            self.assertEqual(d["parameter_series"]["fit:heart_rate"],[[0,110],[1,111],[2,112]])
            self.assertEqual(d["summary"]["duration_s"],2)
            self.assertEqual(d["parameter_series"]["height"][0][1],200)
            gz=Path(directory)/"track.fit.gz";gz.write_bytes(gzip.compress(fit_bytes()))
            self.assertEqual(read_ride(gz,timezone.utc)["duration_s"],2)
            a=Archive(directory,Path(directory)/"index.sqlite",timezone.utc)
            rides,errors=a.scan();self.assertEqual(errors,0);self.assertEqual(len(rides),1)
            self.assertEqual(rides[0]["id"],"track.fit")
    def test_link(self):
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory)/"track.fit";p.write_bytes(fit_bytes())
            d=read_ride(p,timezone.utc,detail=True)
            main={"summary":dict(d["summary"]),"route_points":[],"parameters":{},"parameter_series":{},"charts":{},"map_geojson":{"features":[]}}
            r=combine(main,[({"id":"track.fit","offset":0},d)],{"position":"auto"})
            self.assertEqual(len(r["route_points"]),3)
            self.assertIn("linked:track.fit:fit:heart_rate",r["parameter_series"])
            self.assertFalse(main["route_points"])
            entries=[{"id":k,**d["summary"]} for k in ("a","b")]
            self.assertIn("a",validate_links({"a":{"sources":[{"id":"b","offset":0}]}},entries))
            with self.assertRaises(ValueError):validate_links({"a":{"sources":[{"id":"b","offset":1000}]}},entries)
    def test_maps(self):
        example={"name":"Test","type":"xyz","url":"https://tiles.example/{z}/{x}/{y}.png?key={api_key}","attribution":"Source","api_key":"secret","use_to_export":True}
        self.assertTrue(validate_maps([example])[0]["use_to_export"])
        self.assertTrue(validate_maps([{**example,"url":"https://api.mapy.com/{z}/{x}/{y}"}])[0]["use_to_export"])
        self.assertFalse(validate_maps([{**example,"use_to_export":False}])[0]["use_to_export"])
        self.assertEqual(validate_maps([{**example,"maxNativeZoom":20}])[0]["maxNativeZoom"],20)
        with self.assertRaises(ValueError):validate_maps([{**example,"maxNativeZoom":31}])
        self.assertFalse(validate_maps([{"name":"Google","type":"google","use_to_export":True}])[0]["use_to_export"])
        with self.assertRaises(ValueError):validate_maps([{**example,"url":"file:///tmp"}])
