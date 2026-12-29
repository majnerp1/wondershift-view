"""Poznámky LAP: zdrojová identita, opakované souřadnice, neměnný originál."""
from datetime import timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from test_archive_identity import Archive

class NoteEdit(unittest.TestCase):
    def test_edit_lap_notes_and_link(self):
        with TemporaryDirectory() as work:
            root=Path(work)/"rides";root.mkdir()
            for name in ("a","b"):
                rows=[]
                for i in range(3):
                    ts=f"2026-01-01T10:00:0{i}Z"
                    rows.append({"type":"Feature","geometry":{"type":"Point","coordinates":[14,50]},
                        "properties":{"kind":"sample","time":ts,**({"_manual_laps":[ts]} if i==1 else {})}})
                (root/(name+".geojson")).write_text(json.dumps({"type":"FeatureCollection","features":rows}))
            original={p:p.read_bytes() for p in root.glob("*.geojson")}
            a=Archive(root,Path(work)/"index.sqlite",timezone.utc);a.scan()
            def lap(key):
                return next(m["properties"] for m in a.detail(key)["map_geojson"]["features"] if m["properties"]["kind"]=="lap")
            p=lap("a");self.assertEqual(p["point_ref"][0],"a")
            ref=p["point_ref"]
            a.save_note("a",ref[1],ref[2],"Pauza","Původní",point_source=ref[0],lap_time=p["lap_time"])
            n=a.detail("a")["ride_notes"][0]
            a.save_note("a",0,0,"Nová","Změněná",note_id=n["id"],edit=True)
            after=a.detail("a")["ride_notes"][0]
            self.assertEqual(after,{**n,"label":"Nová","text":"Změněná"})
            self.assertEqual(lap("a"),p)
            with self.assertRaises(ValueError):a.save_note("b",0,0,"Zásah",note_id=n["id"],edit=True)
            with self.assertRaises(ValueError):a.save_note("a",ref[1],ref[2],"Dup",point_source=ref[0],lap_time=p["lap_time"])
            a.links={"b":{"sources":[{"id":"a","offset":0}],"position":"auto"}}
            self.assertIn(n["id"],[x["id"] for x in a.detail("b")["ride_notes"]])
            a.save_note("b",0,0,"Přes link","Text",note_id=n["id"],edit=True)
            self.assertEqual(a.detail("a")["ride_notes"][0]["label"],"Přes link")
            a.save_note("b",0,0,"",note_id=n["id"])
            self.assertFalse(a.detail("a")["ride_notes"]);self.assertEqual(lap("a"),p)
            for path,body in original.items():self.assertEqual(path.read_bytes(),body)
