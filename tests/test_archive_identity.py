"""Regrese univerzálního archivu bez Home Assistantu (pouze stdlib)."""
from datetime import timezone
import importlib.util
import json
from pathlib import Path
import tempfile
import types
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]/"custom_components"/"wondershift_view"
pkg=types.ModuleType("view_test")
pkg.__path__=[str(ROOT)]
sys.modules["view_test"]=pkg
from view_test.archive import Archive, read_ride

GPX='''<gpx xmlns="http://www.topografix.com/GPX/1/1" xmlns:ww="urn:bmw-wonderwheel:ride:1">
<trk><extensions><ww:telemetry>{metadata}</ww:telemetry></extensions><trkseg>
<trkpt lat="50" lon="14"><ele>200</ele><time>2026-01-01T10:00:00Z</time></trkpt>
<trkpt lat="50.001" lon="14.002"><ele>220</ele><time>2026-01-01T10:00:30Z</time></trkpt>
</trkseg></trk></gpx>'''
META='<ww:s t="2026-01-01T10:00:00Z"><ww:v g="esp" id="VIN">ABC1234</ww:v><ww:v g="esp" id="VIN_SOURCE">CAN</ww:v><ww:v g="esp" id="BRIDGE_MAC">12:34:56:78:90:ab</ww:v></ww:s>'

class TestRide(unittest.TestCase):
    def test_gpx_metadata_preserves_computation(self):
        with tempfile.TemporaryDirectory() as work:
            a=Path(work)/"a.gpx"; b=Path(work)/"b.gpx"
            a.write_text(GPX.format(metadata="")); b.write_text(GPX.format(metadata=META))
            old=read_ride(a,timezone.utc,detail=True)
            new=read_ride(b,timezone.utc,detail=True)
            self.assertEqual(new["summary"].pop("vehicle_vins"),["ABC1234"])
            self.assertNotIn("bridge_macs",new["summary"])
            self.assertEqual(new["summary"].pop("source_identifiers"),["1234567890ab"])
            self.assertEqual(new["summary"].pop("vin_sources"),["CAN"])
            self.assertEqual(new,old)
            self.assertEqual(read_ride(a,timezone.utc,geometry_only=True),read_ride(b,timezone.utc,geometry_only=True))

    def test_geojson_sparse_and_mixed(self):
        with tempfile.TemporaryDirectory() as work:
            path=Path(work)/"r.geojson"
            props=[{"VIN":"ABC1234","VIN_SOURCE":"CAN"}, {}, {"VIN":"XYZ9999","VIN_SOURCE":"SIMULATOR"},
                   {"VIN":"UNKNOWN","BRIDGE_MAC":"dd14"}]
            data={"type":"FeatureCollection","features":[
                {"type":"Feature","geometry":{"type":"Point","coordinates":[14+i/1000,50]},
                 "properties":{"kind":"sample","time":f"2026-01-01T10:00:0{i}Z","esp":p}}
                for i,p in enumerate(props)]}
            path.write_text(json.dumps(data))
            result=read_ride(path,timezone.utc)
            self.assertEqual(result["vehicle_vins"],["ABC1234","XYZ9999"])
            self.assertEqual(result["vin_sources"],["CAN","SIMULATOR"])
            self.assertNotIn("bridge_macs",result)

    def test_index_migration(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)/"rides";root.mkdir()
            (root/"ride.gpx").write_text(GPX.format(metadata=META))
            archive=Archive(root,Path(work)/"rides.db",timezone.utc)
            with archive.connect() as db,db:
                path=root/"ride.gpx"; st=path.stat()
                db.execute("INSERT INTO rides VALUES (?,?,?,?,?)",("ride",path.name,st.st_size,st.st_mtime_ns,json.dumps({"start_at":None})))
                db.execute("PRAGMA user_version=2")
            rides,errs=archive.scan()
            self.assertEqual(errs,0)
            self.assertEqual(rides[0]["vehicle_vins"],["ABC1234"])
            self.assertNotIn("bridge_macs",archive.detail("ride")["summary"])
            with archive.connect() as db:
                self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],5)

    def test_strip_legacy_mac_without_rescan(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)/"rides";root.mkdir()
            archive=Archive(root,Path(work)/"rides.db",timezone.utc)
            with archive.connect() as db,db:
                db.execute("INSERT INTO rides VALUES (?,?,?,?,?)",("ride","ride.gpx",1,2,json.dumps({"start_at":None,"vehicle_vins":["ABC1234"],"bridge_macs":["1234567890ab"]})))
                db.execute("PRAGMA user_version=3")
            with archive.connect() as db:
                result=json.loads(db.execute("SELECT summary FROM rides").fetchone()[0])
                self.assertEqual(result,{"start_at":None,"vehicle_vins":["ABC1234"]})
                self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0],4)
            self.assertNotIn("bridge_macs",archive.list()[0])

if __name__=="__main__":
    unittest.main()
