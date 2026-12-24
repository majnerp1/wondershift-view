"""Regrese zobrazení nových polí, GPX bez motocyklu, časové přiřazení."""
from datetime import timezone
import json
from pathlib import Path
import tempfile
import unittest
from test_archive_identity import read_ride, GPX
from view_test.vehicle_profiles import validate

class TestParameters(unittest.TestCase):
    def test_geojson_numeric_fields_and_speed(self):
        with tempfile.TemporaryDirectory() as work:
            path=Path(work)/"ride.geojson"
            rows=[]
            for i,(speed,lean) in enumerate([(20,-25),(None,35)]):
                rows.append({"type":"Feature","geometry":{"type":"Point","coordinates":[14+i/1000,50,250]},
                     "properties":{"kind":"sample","time":f"2026-01-01T10:00:0{i}Z",
                     "moto":{"SPEED_KMH":speed,"LEAN_DEG":lean},"gps":{"gps_speed_mps":10},
                     "dbc":{"Temp":{"value":15+i,"unit":"°C","mapped":True},"Missing":{"value":None},"Off":{"value":0,"mapped":False}}}})
            path.write_text(json.dumps({"type":"FeatureCollection","features":rows}))
            result=read_ride(path,timezone.utc,detail=True)
            self.assertEqual(result["parameter_series"]["speed_auto"],[[0,20],[1,36]])
            self.assertEqual(result["parameter_series"]["moto:LEAN_DEG"],[[0,-25],[1,35]])
            self.assertNotIn("dbc:Missing",result["parameters"])
            self.assertNotIn("dbc:Off",result["parameters"])
            self.assertEqual(result["summary"]["max_speed_auto_kmh"],36)
            self.assertTrue(any(f["properties"]["kind"]=="max_param:moto:LEAN_DEG" for f in result["map_geojson"]["features"]))
    def test_gpx_with_and_without_motorcycle(self):
        with tempfile.TemporaryDirectory() as work:
            p=Path(work)/"walk.gpx";p.write_text(GPX.format(metadata=""))
            plain=read_ride(p,timezone.utc,detail=True)
            self.assertIn("gps",plain["parameters"]);self.assertIn("height",plain["parameters"])
            self.assertNotIn("rpm",plain["parameters"])
            meta='<ww:s t="2026-01-01T10:00:01Z" fix_t="2026-01-01T10:00:00Z"><ww:v g="moto" id="RPM" u="rpm">1200</ww:v></ww:s>'
            p.write_text(GPX.format(metadata=meta))
            enriched=read_ride(p,timezone.utc,detail=True)
            self.assertEqual(enriched["parameter_series"]["rpm"],[[1,1200]])
            self.assertEqual(len(enriched["route_points"]),len(plain["route_points"]))

    def test_profiles_overlap_and_transfer(self):
        a={"id":"a","name":"F850GS","vin":"","assignments":[{"mac":"112233445566","from":"2026-01-01T00:00:00Z","to":"2026-02-01T00:00:00Z"}]}
        b={"id":"b","name":"Another","vin":"","assignments":[{"mac":"112233445566","from":"2026-02-01T00:00:00Z","to":""}]}
        self.assertEqual(len(validate({"profiles":[a,b],"overrides":{"ride":"a"}})["profiles"]),2)
        b["assignments"][0]["from"]="2026-01-15T00:00:00Z"
        with self.assertRaises(ValueError):validate({"profiles":[a,b]})
