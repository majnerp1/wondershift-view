"""HTTP attachment regression with aiohttp; HA authentication is simulated."""
import asyncio
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

class FakeView:
    @staticmethod
    def json(data):
        return web.json_response(data)

modules = {"homeassistant": types.ModuleType("homeassistant"),
           "homeassistant.components": types.ModuleType("homeassistant.components"),
           "homeassistant.components.http": types.SimpleNamespace(HomeAssistantView=FakeView),
           "homeassistant.const": types.SimpleNamespace(EVENT_HOMEASSISTANT_STOP="stop")}
file = Path(__file__).parents[1] / "custom_components/wondershift_view/export_download.py"
spec = importlib.util.spec_from_file_location("export_download_test", file)
mod = importlib.util.module_from_spec(spec)
with patch.dict(sys.modules, modules):
    spec.loader.exec_module(mod)

class FakeHass:
    bus = types.SimpleNamespace(async_listen_once=lambda *args: None)
    async_create_task = staticmethod(asyncio.create_task)

class TestTemporaryDownload(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.view = mod.ExportDownload(FakeHass())
        @web.middleware
        async def auth(request, handler):
            user = request.headers.get("X-Test-User")
            if not user:
                raise web.HTTPUnauthorized()
            request["hass_user"] = types.SimpleNamespace(id=user,is_admin=user in ("alice","bob"))
            return await handler(request)
        app = web.Application(middlewares=[auth])
        app.router.add_post(mod.BASE, self.view.post)
        async def download(request):
            return await self.view.get(request, **request.match_info)
        app.router.add_get(mod.BASE+"/{ticket}",download)
        self.client = TestClient(TestServer(app))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
        await self.view._stop(None)
    async def upload(self, name="20261227_181800_RIDE.geojson", user="alice", content_type="application/geo+json",data=b"{}"):
        return await self.client.post(mod.BASE,params={"filename":name},headers={"X-Test-User":user,"Content-Type":content_type},data=data)
    async def test_attachment_and_ownership(self):
        resp=await self.upload()
        self.assertEqual(resp.status,200)
        result=await resp.json();path=result["path"];self.assertEqual(result["expires"],300)
        self.assertEqual((await self.client.get(path)).status,401)
        self.assertEqual((await self.client.get(path,headers={"X-Test-User":"bob"})).status,404)
        response=await self.client.get(path,headers={"X-Test-User":"alice"})
        self.assertEqual(await response.read(),b"{}")
        self.assertEqual(response.headers["Content-Disposition"],'attachment; filename="20261227_181800_RIDE.geojson"')
        self.assertEqual(response.headers["Content-Type"],"application/geo+json")
        self.assertEqual(response.headers["Cache-Control"],"private, no-store")
        ticket=path.rsplit("/",1)[1]
        stored=self.view._files[ticket][2]
        self.view._files[ticket][3].cancel()
        self.view._expire(ticket)
        await asyncio.sleep(.05)
        self.assertFalse(stored.exists())
        self.assertEqual((await self.client.get(path,headers={"X-Test-User":"alice"})).status,404)
    async def test_restrictions(self):
        self.assertEqual((await self.upload("../x.geojson")).status,400)
        self.assertEqual((await self.upload("x.html")).status,400)
        self.assertEqual((await self.upload(content_type="text/html")).status,400)
        self.assertEqual((await self.upload(user="guest")).status,403)
        with patch.object(mod,"MAX_BYTES",4):
            self.assertEqual((await self.upload(data=b"12345")).status,413)
        self.assertEqual((await self.upload()).status,200)
        self.assertEqual((await self.upload()).status,200)
        self.assertEqual((await self.upload()).status,429)
