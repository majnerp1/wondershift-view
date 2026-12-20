"""Hostový test parseru a životního cyklu kontaktu s minimálními HA stuby."""
import asyncio
from datetime import datetime, timezone
from pathlib import Path
from types import ModuleType, SimpleNamespace
import importlib.util
import sys
import unittest

def module(name, **attrs):
    m=ModuleType(name)
    m.__dict__.update(attrs)
    sys.modules[name]=m
    return m
class Restore:
    hass=None
    async def async_added_to_hass(self): pass
    async def async_get_last_sensor_data(self): return SimpleNamespace(native_value="2026-01-01T10:00:00+00:00")
    def async_write_ha_state(self): self.writes=getattr(self,"writes",0)+1
class Registry:
    known=[]
    def async_get(self,hass): return self
    def async_entries_for_config_entry(self,reg,id): return self.known
reg=Registry()
callbacks=[]
async def subscribe(hass,topic,callback,qos):
    callbacks.append((topic,callback,qos))
    return lambda: callbacks.clear()
module("homeassistant")
module("homeassistant.components",mqtt=SimpleNamespace(async_subscribe=subscribe))
module("homeassistant.components.sensor",RestoreSensor=Restore,SensorDeviceClass=SimpleNamespace(TIMESTAMP="timestamp"))
module("homeassistant.const",EntityCategory=SimpleNamespace(DIAGNOSTIC="diagnostic"))
module("homeassistant.core",callback=lambda f:f)
module("homeassistant.helpers",entity_registry=reg)
module("homeassistant.helpers.device_registry",DeviceInfo=lambda **kw:kw)
module("homeassistant.util",dt=SimpleNamespace(utcnow=lambda:datetime.now(timezone.utc),parse_datetime=datetime.fromisoformat))
source=Path(__file__).resolve().parents[1]/"custom_components"/"wondershift_view"/"bridge_contact.py"
spec=importlib.util.spec_from_file_location("bridge_contact",source)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class TestContact(unittest.TestCase):
    def test_parser(self):
        for topic in ["wondershift/dd14/system","wondershift/112233445566/android/system",
                      "wondershift/112233445566/bike"]:
            self.assertIsNone(m.bridge_identity(topic,"FW=1.0.0;UPTIME_S=2"))
        self.assertIsNone(m.bridge_identity("wondershift/112233445566/system","FW=1.0.0;UPTIME_S=2",True))
        self.assertIsNone(m.bridge_identity("wondershift/112233445566/system","FW=1.0.0;UPTIME_S=NA"))
        self.assertEqual(m.bridge_identity("wondershift/112233445566/system","FW=1.0.0;UPTIME_S=2"),"112233445566")
    def test_lifecycle(self):
        async def run():
            reg.known=[SimpleNamespace(unique_id=m.PREFIX+"112233445566")]
            sensors=[]
            hass=SimpleNamespace(config_entries=SimpleNamespace(async_entries=lambda _:["mqtt"]))
            entry=SimpleNamespace(entry_id="archive",async_on_unload=lambda f:None)
            await m.async_setup_contacts(hass,entry,sensors.extend)
            self.assertEqual(len(sensors),1)
            await sensors[0].async_added_to_hass()
            self.assertEqual(sensors[0]._attr_native_value.year,2026)
            for mac,retained in [("aabbccddeeff",True),("112233445566",False),("aabbccddeeff",False),("aabbccddeeff",False)]:
                callbacks[0][1](SimpleNamespace(topic=f"wondershift/{mac}/system",payload="FW=1.0.0;UPTIME_S=15",retain=retained))
            self.assertEqual(len(sensors),2)
            self.assertEqual(sensors[1]._attr_device_info["identifiers"],{("mqtt","wondershift-aabbccddeeff")})
            self.assertIsNotNone(sensors[1]._attr_native_value)
        asyncio.run(run())
if __name__=="__main__": unittest.main()
