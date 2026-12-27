"""Test typů aktivity, zdrojů parametrů a regrese časového párování."""
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
import sys, tempfile, json, unittest
from test_archive_identity import read_ride, Archive, GPX
from view_test.activity_types import summary_of, categories
from view_test.fit_reader import fit_geojson
from view_test.record_links import combine
from view_test.ride_parameters import parameters

class Frame:
    def __init__(self,name,**values):
        self.name=name
        self.fields=[SimpleNamespace(name=k,value=v,units={"heart_rate":"bpm","cadence":"rpm"}.get(k,"")) for k,v in values.items()]

class Reader:
    def __init__(self,*args,**kwargs):pass
    def __enter__(self):
        now=datetime(2026,1,1,tzinfo=timezone.utc)
        return iter([Frame("sport",sport="cycling",sub_sport="generic"),
           Frame("record",timestamp=now,position_lat=int(50/180*2**31),position_long=int(14/180*2**31),heart_rate=110,unknown_135=50,enhanced_altitude=200),
           Frame("record",timestamp=now.replace(second=1),heart_rate=120,enhanced_altitude=210),
           Frame("record",timestamp=now.replace(second=2),position_lat=int(50.001/180*2**31),position_long=int(14.001/180*2**31),heart_rate=130,enhanced_altitude=220),
           Frame("lap",timestamp=now.replace(second=1),lap_trigger="manual"),
           Frame("lap",timestamp=now.replace(second=2),lap_trigger="distance"),
           Frame("lap",timestamp=now.replace(second=20),lap_trigger="manual"),
           Frame("session",sport="cycling",sub_sport="generic")])
    def __exit__(self,*args):pass

class ActivityTests(unittest.TestCase):
    def test_categories(self):
        self.assertEqual(summary_of(["cycling"])["activity_types"],["Kolo"])
        self.assertEqual(summary_of([2])["activity_types"],["Kolo"])
        self.assertEqual(summary_of(["motorcycling"])["activity_types"],["Moto"])
        self.assertEqual(summary_of(["cross_country_skiing"])["activity_types"],["Běžky"])
        self.assertEqual(summary_of(["generic"]),{})
        self.assertFalse(summary_of(["unknown_123"]).get("activity_types"))
        self.assertEqual(categories("",{}),[""])
        self.assertEqual(categories("Garmin",summary_of(["cycling"])),["Garmin","Kolo"])
        self.assertEqual(categories("moto",summary_of(["motorcycling"])),["Moto"])
        self.assertEqual(categories("Rodina",{}),["Rodina"])
    def test_gpx_and_archive(self):
        with tempfile.TemporaryDirectory() as work:
            folder=Path(work)/"Garmin";folder.mkdir()
            root=Path(work)
            p=folder/"a.gpx";p.write_text(GPX.format(metadata="").replace("<trk>","<trk><type>cycling</type>").replace("<ele>200</ele>","<ele>200</ele><extensions><hr>120</hr></extensions>"))
            d=read_ride(p,timezone.utc,detail=True)
            self.assertEqual(d["summary"]["activity_types"],["Kolo"])
            self.assertEqual(d["parameter_series"]["gpx:hr"],[[0,120]])
            self.assertNotIn("dbc:hr",d["parameter_series"])
            (root/"plain.gpx").write_text(GPX.format(metadata=""))
            a=Archive(root,root/"index.sqlite",timezone.utc)
            rides,errors=a.scan()
            self.assertEqual(errors,0)
            by_id={r["id"]:r for r in rides}
            self.assertEqual(by_id["Garmin/a"]["categories"],["Garmin","Kolo"])
            self.assertEqual(by_id["plain"]["categories"],[""])
    def test_fit_reader_and_link(self):
        decoder=SimpleNamespace(FitReader=Reader,FitDataMessage=Frame,FitError=Exception,CrcCheck=SimpleNamespace(RAISE=1),ErrorHandling=SimpleNamespace(RAISE=1))
        with tempfile.TemporaryDirectory() as work, patch.dict(sys.modules,{"fitdecode":decoder}):
            root=Path(work);p=root/"a.fit";p.write_bytes(b"fixture")
            d=read_ride(p,timezone.utc,detail=True)
            self.assertEqual(d["summary"]["activity_types"],["Kolo"])
            laps=[m for m in d["map_geojson"]["features"] if m["properties"]["kind"]=="lap"]
            self.assertEqual(len(laps),1)
            self.assertEqual(laps[0]["properties"]["Čas"],"2026-01-01T00:00:01+00:00")
            self.assertEqual(d["parameter_series"]["fit:heart_rate"],[[0,110],[1,120],[2,130]])
            self.assertEqual(d["parameters"]["fit:heart_rate"]["label"],"Heart rate · FIT")
            self.assertEqual(d["parameters"]["fit:unknown_135"]["label"],"Unknown field 135 · FIT")
            self.assertEqual(d["parameter_series"]["height"],[[0,200],[1,210],[2,220]])
            main={**d,"summary":{**d["summary"],"activity_types":["Moto"]}}
            result=combine(main,[({"id":"a.fit","offset":0},d)],{"position":"main"})
            self.assertEqual(result["summary"]["activity_types"],["Moto"])
            self.assertIn("linked:a.fit:fit:heart_rate",result["parameter_series"])
            self.assertNotIn("linked:a.fit:fit:heart_rate",main["parameter_series"])
    def test_motorcycle_telemetry_only(self):
        rows=[{"type":"Feature","geometry":None,"properties":{"kind":"sample","time":"2026-01-01T10:00:00Z","moto":{"RPM":1200}}}]
        d=read_ride(Path("m.geojson"),timezone.utc,detail=True,data={"type":"FeatureCollection","features":rows})
        self.assertEqual(d["summary"]["activity_types"],["Moto"])
        self.assertEqual(list(parameters({"dbc":{"heart_rate":{"value":100,"unit":"bpm"}}},None))[0][0],"dbc:heart_rate")
