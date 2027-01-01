"""Regrese migrace na dočasných adresářích, bez skutečných identifikátorů."""
import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from test_archive_identity import Archive
from view_test.archive_metadata import migrate_archive_metadata, write_archive_metadata, read_archive_metadata
from datetime import timezone

LINKS = {"main.gpx":{"sources":[{"id":"supplement.fit","offset":1.5}],"position":"auto","parameters":{"height":"supplement.fit"}}}
PROFILES = {"profiles":[{"id":"demo","name":"Demo","vin":"","assignments":[]}],"overrides":{"main.gpx":"demo"}}

class Store:
    """Simulace persistence a chyby HA úložiště."""
    def __init__(self, value=None, fail=False):
        self.value=copy.deepcopy(value)
        self.fail=fail
    async def async_load(self):
        return copy.deepcopy(self.value)
    async def async_save(self, value):
        if self.fail: raise OSError("test")
        self.value=copy.deepcopy(value)

async def run(fn,*args):
    return fn(*args)

class MetadataTests(unittest.IsolatedAsyncioTestCase):
    async def test_migrate_restart_transfer_and_index(self):
        with tempfile.TemporaryDirectory() as d:
            s,p,b=Store({"maps":[{"name":"demo"}],"links":LINKS}),Store(PROFILES),Store()
            result=await migrate_archive_metadata(d,run,s,p,b)
            self.assertEqual(result,({"maps":[{"name":"demo"}]},LINKS,PROFILES,False))
            self.assertEqual(s.value,{"maps":[{"name":"demo"}]})
            self.assertEqual(p.value,{"migrated":True})
            self.assertEqual(read_archive_metadata(d,"vehicles"),PROFILES)
            self.assertEqual(read_archive_metadata(d,"links"),LINKS)
            write_archive_metadata(d,"links",{})
            self.assertEqual((await migrate_archive_metadata(d,run,s,p,b))[1],{})
            # Nová instalace HA bez starých Store, stejný archiv včetně ručních přiřazení.
            self.assertEqual((await migrate_archive_metadata(d,run,Store(),Store(),Store()))[1:3],({},PROFILES))
            a=Archive(d,Path(d)/"index.sqlite",timezone.utc)
            self.assertEqual(a.scan(),([],0))
            self.assertEqual(read_archive_metadata(d,"vehicles"),PROFILES)

    async def test_conflict_retry_and_cleanup_failure(self):
        with tempfile.TemporaryDirectory() as d:
            write_archive_metadata(d,"links",{})
            write_archive_metadata(d,"vehicles",{"profiles":[],"overrides":{}})
            s,p,b=Store({"maps":[],"links":LINKS}),Store(PROFILES,True),Store()
            with self.assertRaises(OSError):
                await migrate_archive_metadata(d,run,s,p,b)
            self.assertEqual(b.value,{"links":[LINKS],"vehicles":[PROFILES]})
            p.fail=False
            result=await migrate_archive_metadata(d,run,s,p,b)
            self.assertEqual(result[1:3],({},{"profiles":[],"overrides":{}}))
            self.assertEqual(b.value,{"links":[LINKS],"vehicles":[PROFILES]})

    async def test_write_failure_preserves_legacy_and_existing_file(self):
        with tempfile.TemporaryDirectory() as d:
            s,p,b=Store({"maps":[],"links":LINKS}),Store(PROFILES),Store()
            with patch("view_test.archive_metadata.os.replace",side_effect=OSError("test")):
                with self.assertRaises(OSError):
                    await migrate_archive_metadata(d,run,s,p,b)
            self.assertEqual(s.value["links"],LINKS)
            self.assertEqual(p.value,PROFILES)
            self.assertEqual(list(Path(d).iterdir()),[])
            write_archive_metadata(d,"links",LINKS)
            with patch("view_test.archive_metadata.os.replace",side_effect=OSError("test")):
                with self.assertRaises(OSError): write_archive_metadata(d,"links",{})
            self.assertEqual(read_archive_metadata(d,"links"),LINKS)

    async def test_corrupt_file_and_new_archive(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual((await migrate_archive_metadata(d,run,Store(),Store(),Store()))[1:3],({},{"profiles":[],"overrides":{}}))
            self.assertEqual(list(Path(d).iterdir()),[])
            path=Path(d)/"wondershift-links.json"
            path.write_text("invalid")
            s,p,b=Store({"maps":[],"links":LINKS}),Store(PROFILES),Store()
            with self.assertRaises(ValueError):
                await migrate_archive_metadata(d,run,s,p,b)
            self.assertEqual(path.read_text(),"invalid")
            self.assertEqual(s.value["links"],LINKS)
            self.assertEqual(p.value,PROFILES)
