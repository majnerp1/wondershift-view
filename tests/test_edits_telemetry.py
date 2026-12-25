"""Regrese virtuálních úprav: čas, telemetrie, propojení skrytého originálu."""
from datetime import timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from test_archive_identity import Archive
from view_test.record_links import validate_links, combine

class EditsTelemetry(unittest.TestCase):
    def test_split_repeated_coordinates_and_dormant_link(self):
        with TemporaryDirectory() as work:
            root=Path(work)/'rides';root.mkdir()
            coordinates=[[14,50,200],[14,50,201],[14.001,50,202],[14.002,50,203]]
            points=[]
            for i,coords in enumerate(coordinates):
                points.append({'type':'Feature','geometry':{'type':'Point','coordinates':coords},
                    'properties':{'kind':'sample','time':f'2026-01-01T10:00:0{i*2}Z',
                        'moto':{'RPM':1000+100*i,'LEAN_DEG':i,'SPEED_KMH':20+i}}})
            points.append({'type':'Feature','geometry':None,'properties':{'kind':'sample',
                'time':'2026-01-01T10:00:05Z','moto':{'RPM':9999}}})
            features=points+[{'type':'Feature','geometry':{'type':'LineString','coordinates':coordinates},'properties':{'kind':'track'}}]
            source=root/'ride.geojson';source.write_text(json.dumps({'type':'FeatureCollection','features':features}))
            a=Archive(root,Path(work)/'index.sqlite',timezone.utc)
            rides,_=a.scan()
            original=source.read_bytes()
            # Simulace dříve uloženého pravidla, jehož hlavní jízda se skryje.
            other={'id':'fit','start_at':rides[0]['start_at'],'duration_s':6}
            a.links=validate_links({'ride':{'sources':[{'id':'fit'}]}},rides+[other])
            eid=a.save_edit('Split',[{'ride':'ride','segment':0,'start':0,'end':1}],split=True)
            key='edit-'+eid+'-1'
            result=a.detail(key)
            self.assertEqual(result['summary']['duration_s'],4)
            self.assertEqual(result['parameter_series']['rpm'],[[0,1100],[2,1200],[3,9999],[4,1300]])
            self.assertIn('max_lean',[x['properties']['kind'] for x in result['map_geojson']['features']])
            visible=a.list()+[other]
            links=validate_links({**a.links,key:{'sources':[{'id':'fit'}]}},visible,a.links)
            self.assertIn('ride',links);self.assertIn(key,links)
            # Starý souhrn se rekonstruuje bez zásahu do uloženého řezu.
            edits=a.read_edits()
            out=edits[eid]['outputs'][1];out.pop('summary_version');out['summary']['max_speed_can_kmh']=None
            a.write_edits(edits)
            self.assertEqual(next(r for r in a.list() if r['id']==key)['max_speed_can_kmh'],23)
            linked=combine(result,[({'id':'fit','offset':0},result)],{'position':'fit'})
            self.assertIn('max_lean',[x['properties']['kind'] for x in linked['map_geojson']['features']])
            a.undo_edit(eid)
            self.assertEqual(source.read_bytes(),original)
            self.assertIn('ride',validate_links(links,a.list()+[other],links))
