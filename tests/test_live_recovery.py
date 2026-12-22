from test_archive_identity import Archive,read_ride,timezone
from view_test.live_recovery import recover,cleanup,pending
from pathlib import Path
import tempfile
import gzip
import json
import unittest

RIDE="20261222-080000_dc180d04db"
HEADER=b"utc,latitude,longitude,speed_kmh,rpm,esp_json,dbc_json\n"
A=b'2026-12-22T08:00:00Z,50,14,0,900,"{""VIN"":""ABC1234"",""VIN_SOURCE"":""CAN""}","{}"\n'
B=b'2026-12-22T08:05:00Z,50.1,14.1,25,2000,"{}","{}"\n'
def part(root,offset,data):
    p=root/f"{RIDE}.live.{offset:016d}.csv.gz"
    p.write_bytes(gzip.compress(data));return p

class TestRecovery(unittest.TestCase):
    def test_contiguous_recovery_and_full_priority(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            first=part(root,0,HEADER+A)
            second=part(root,len(HEADER+A),B)
            archive=Archive(root,root/"db.sqlite",timezone.utc)
            validate=lambda p:read_ride(p,timezone.utc)
            self.assertEqual(pending(root)[0]["parts"],2)
            result=recover(root,RIDE,validate)
            self.assertTrue(first.exists() and second.exists())
            with gzip.open(result,"rt") as f: data=json.load(f)
            self.assertEqual(data["features"][0]["properties"]["moto"]["SPEED_KMH"],0)
            self.assertEqual(validate(result)["vehicle_vins"],["ABC1234"])
            rides,errs=archive.scan()
            self.assertEqual((len(rides),errs),(1,0))
            self.assertTrue(rides[0]["recovered"])
            self.assertEqual(cleanup(root,RIDE,validate),2)
            original=result.with_name(RIDE+"_full_ride.geojson.gz")
            original.write_bytes(result.read_bytes())
            rides,errs=archive.scan()
            self.assertEqual((len(rides),errs),(1,0))
            self.assertNotIn("recovered",rides[0])
            self.assertEqual(archive.ride_path(rides[0]["id"]),original)
    def test_gap_and_corrupt_and_modified(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            first=part(root,0,HEADER+A)
            second=part(root,len(HEADER+A)+1,B)
            validate=lambda p:read_ride(p,timezone.utc)
            with self.assertRaises(ValueError):recover(root,RIDE,validate)
            second.unlink()
            second=part(root,len(HEADER+A),B)
            second.write_bytes(b"bad")
            with self.assertRaises(OSError):recover(root,RIDE,validate)
            second=part(root,len(HEADER+A),B)
            recover(root,RIDE,validate)
            second.write_bytes(gzip.compress(B+B))
            with self.assertRaises(ValueError):cleanup(root,RIDE,validate)
            self.assertTrue(first.exists() and second.exists())
    def test_retry_replaces_same_offset_with_larger_part(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            path=part(root,0,HEADER+A)
            self.assertEqual(part(root,0,HEADER+A+B),path)
            result=recover(root,RIDE,lambda p:read_ride(p,timezone.utc))
            self.assertEqual(read_ride(result,timezone.utc)["duration_s"],300)
    def test_legacy_and_late_full(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            (root/(RIDE+".live.csv")).write_bytes(HEADER+A+B)
            result=recover(root,RIDE,lambda p:read_ride(p,timezone.utc))
            self.assertTrue(result.exists())
    def test_category_isolation_and_late_full(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            moto=root/"Moto";moto.mkdir()
            car=root/"Auto";car.mkdir()
            part(moto,0,HEADER+A+B);part(car,0,HEADER+A+B)
            validate=lambda p:read_ride(p,timezone.utc)
            self.assertEqual({r["id"] for r in pending(root)},{"Moto/"+RIDE,"Auto/"+RIDE})
            result=recover(root,"Moto/"+RIDE,validate)
            self.assertEqual(result.parent,moto/"2026")
            archive=Archive(root,root/"db.sqlite",timezone.utc)
            self.assertEqual(len(archive.scan()[0]),1)
            original=result.with_name(RIDE+"_full_ride.geojson.gz")
            original.write_bytes(result.read_bytes())
            self.assertEqual(len(archive.scan()[0]),1)
            self.assertNotIn("recovered",archive.list()[0])
            self.assertEqual([r["id"] for r in pending(root)],["Auto/"+RIDE])
            with self.assertRaises(ValueError):recover(root,"../"+RIDE,validate)
            self.assertEqual(cleanup(root,"Moto/"+RIDE,validate),1)
            self.assertTrue(list(car.glob("*.gz")))
