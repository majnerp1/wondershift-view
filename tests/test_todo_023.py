from datetime import timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from test_archive_identity import Archive
from view_test.record_links import validate_links

def ride_file(path,fit=False):
    points=[[14+i*.001,50] for i in range(5)]
    rows=[{"type":"Feature","geometry":{"type":"Point","coordinates":p},
        "properties":{"kind":"sample","time":f"2026-01-01T10:00:0{i*2}Z",**({"fit":{"heart_rate":{"value":100+i,"unit":"bpm"}}} if fit else {"moto":{"RPM":1000+i}})}} for i,p in enumerate(points)]
    path.write_text(json.dumps({"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"LineString","coordinates":points},"properties":{"kind":"track"}},*rows]}))

class Todo(unittest.TestCase):
    def test_inherited_links_and_notes(self):
        with TemporaryDirectory() as work:
            root=Path(work);p=root/"bike.geojson";q=root/"watch.geojson"
            ride_file(p);ride_file(q,True);original=p.read_bytes()
            a=Archive(root,root/"index.sqlite",timezone.utc);rides,_=a.scan()
            a.links=validate_links({"bike":{"sources":[{"id":"watch","offset":0}],"position":"main","parameters":{"height":"watch"}}},rides)
            a.save_note("bike",1,4,"Oběd","test")
            self.assertEqual(len(a.detail("bike")["ride_notes"]),1)
            eid=a.save_edit("Split",[{"ride":"bike","segment":0,"start":0,"end":2}],split=True)
            left,right=["edit-"+eid+"-"+str(i) for i in (0,1)]
            for key,expected in [(left,[[0,100],[2,101],[4,102]]),(right,[[0,102],[2,103],[4,104]])]:
                d=a.detail(key)
                self.assertEqual(d["parameter_series"]["linked:watch:fit:heart_rate"],expected)
                self.assertEqual(d["inherited_links"]["inherited_from"],"bike")
            self.assertEqual(a.detail(left)["ride_notes"],[])
            note=a.detail(right)["ride_notes"][0]
            self.assertEqual(note["label"],"Oběd")
            self.assertEqual(len(next(r for r in a.list() if r["id"]=="watch")["linked_parents"]),2)
            a.undo_edit(eid);self.assertEqual(a.detail("bike")["ride_notes"][0]["id"],note["id"])
            a.save_note("bike",1,1,"",note_id=note["id"])
            self.assertEqual(a.detail("bike")["ride_notes"],[])
            self.assertEqual(p.read_bytes(),original)
