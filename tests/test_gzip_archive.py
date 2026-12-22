"""GZIP nezmění obsah jízdy ani její identitu."""
from test_archive_identity import GPX, META, Archive, read_ride
from datetime import timezone
import gzip
import json
from pathlib import Path
import tempfile
import unittest

class GzipTests(unittest.TestCase):
    def test_gpx_equivalent(self):
        with tempfile.TemporaryDirectory() as work:
            a = Path(work)/"ride.gpx"
            a.write_text(GPX.format(metadata=META))
            b = a.with_suffix(".gpx.gz")
            b.write_bytes(gzip.compress(a.read_bytes()))
            for options in ({}, {"detail":True}, {"geometry_only":True}):
                self.assertEqual(read_ride(a,timezone.utc,**options),read_ride(b,timezone.utc,**options))
            archive=Archive(Path(work),Path(work)/"rides.db",timezone.utc)
            rides,errors=archive.scan()
            self.assertEqual((len(rides),errors),(1,0))
            self.assertEqual(archive.detail("ride")["summary"]["vehicle_vins"],["ABC1234"])
            a.unlink()
            self.assertEqual(len(archive.scan()[0]),1)
            b.write_bytes(b"broken")
            rides,errors=archive.scan()
            self.assertEqual((len(rides),errors),(1,1))
    def test_geojson_equivalent_and_preferred(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            data={"type":"FeatureCollection","features":[
                {"type":"Feature","geometry":{"type":"Point","coordinates":[14,50]},
                 "properties":{"kind":"sample","time":"2026-01-01T10:00:00Z","esp":{"VIN":"ABC1234","VIN_SOURCE":"CAN"}}}]}
            a=root/"ride_full_ride.geojson"
            a.write_text(json.dumps(data))
            b=root/"ride_full_ride.geojson.gz"
            b.write_bytes(gzip.compress(a.read_bytes()))
            (root/"ride_full_ride.gpx").write_text(GPX.format(metadata=META))
            (root/"ride.live.csv.gz").write_bytes(b"ignored")
            (root/"ride_full_ride.geojson.gz.part").write_bytes(b"ignored")
            for options in ({}, {"detail":True}, {"geometry_only":True}):
                self.assertEqual(read_ride(a,timezone.utc,**options),read_ride(b,timezone.utc,**options))
            archive=Archive(root,root/"rides.db",timezone.utc)
            rides,errors=archive.scan()
            self.assertEqual((len(rides),errors),(1,0))
            self.assertTrue(str(archive.ride_path("ride")).endswith(".geojson.gz"))
