"""Optional, authenticated temporary HTTP download for WebViews ignoring Blob names.

No archive write, no persistent publication. Random paths are bound to the
authenticated HA user. Storage and lifetime are bounded; only known export
formats are served as attachments, never as executable pages.
"""
import asyncio
import re
import tempfile
from pathlib import Path
from uuid import uuid4

from aiohttp import web
from homeassistant.components.http import HomeAssistantView
from homeassistant.const import EVENT_HOMEASSISTANT_STOP

# Návrhový limit 0.2.4 pro dočasný export: ochrana prostoru a životnosti souboru.
# Nejde o změřenou kapacitu konkrétního NAS.
MAX_BYTES = 256 * 1024 * 1024
MAX_FILES = 2
TTL = 300
BASE = "/api/wondershift_view/export_download"
MIME = {"gpx": "application/gpx+xml", "geojson": "application/geo+json",
        "kml": "application/vnd.google-earth.kml+xml", "jpg": "image/jpeg",
        "pdf": "application/pdf", "mp4": "video/mp4", "webm": "video/webm"}


def export_mime(name):
    """Reject paths, header injection, executable and unknown file types."""
    if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,179}", name):
        return None
    return MIME.get(name.rsplit(".", 1)[-1].lower()) if "." in name else None


class ExportDownload(HomeAssistantView):
    """Stage an export only on explicit request; serve via signed HA path."""
    url = BASE
    extra_urls = [BASE + "/{ticket}"]
    name = "api:wondershift_view:export_download"
    requires_auth = True

    def __init__(self, hass):
        self._hass = hass
        self._files = {}
        self._pending = 0
        self._temp = None
        self._closed = False
        self._temp_lock = asyncio.Lock()
        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._stop)

    async def _stop(self, _event):
        self._closed = True
        for _owner, _name, _path, timer in self._files.values():
            timer.cancel()
        self._files.clear()
        async with self._temp_lock:
            if self._temp:
                await asyncio.to_thread(self._temp.cleanup)
                self._temp = None

    def _expire(self, ticket):
        item = self._files.pop(ticket, None)
        if item:
            self._hass.async_create_task(asyncio.to_thread(item[2].unlink, missing_ok=True))

    async def post(self, request, ticket=None):
        if ticket or self._closed:
            raise web.HTTPNotFound()
        user = request["hass_user"]
        if not user.is_admin:
            raise web.HTTPForbidden()
        name = request.query.get("filename", "")
        mime = export_mime(name)
        if not mime or request.content_type != mime:
            raise web.HTTPBadRequest(text="Invalid export filename or type")
        if request.content_length is not None and not 0 < request.content_length <= MAX_BYTES:
            raise web.HTTPRequestEntityTooLarge(max_size=MAX_BYTES, actual_size=request.content_length)
        if self._pending + len(self._files) >= MAX_FILES:
            raise web.HTTPTooManyRequests(text="Temporary export slots are busy")
        self._pending += 1
        token = uuid4().hex
        path = None
        done = False
        try:
            # Disk I/O stays off the HA event loop; serialize directory creation.
            async with self._temp_lock:
                if self._closed:
                    raise web.HTTPServiceUnavailable()
                if self._temp is None:
                    self._temp = await asyncio.to_thread(tempfile.TemporaryDirectory, prefix="wondershift-export-")
                path = Path(self._temp.name) / token
            count = 0
            stream = await asyncio.to_thread(path.open, "xb")
            try:
                async with asyncio.timeout(180):
                    async for chunk in request.content.iter_chunked(256 * 1024):
                        count += len(chunk)
                        if count > MAX_BYTES:
                            raise web.HTTPRequestEntityTooLarge(max_size=MAX_BYTES, actual_size=count)
                        await asyncio.to_thread(stream.write, chunk)
            finally:
                await asyncio.to_thread(stream.close)
            if not count or self._closed:
                raise web.HTTPBadRequest(text="Empty export")
            timer = asyncio.get_running_loop().call_later(TTL, self._expire, token)
            self._files[token] = (user.id, name, path, timer)
            done = True
            return self.json({"path": BASE + "/" + token, "expires": TTL})
        except TimeoutError as exc:
            raise web.HTTPRequestTimeout() from exc
        finally:
            self._pending -= 1
            if not done and path:
                await asyncio.to_thread(path.unlink, missing_ok=True)

    async def get(self, request, ticket=None):
        entry = self._files.get(ticket)
        if not entry or entry[0] != request["hass_user"].id:
            raise web.HTTPNotFound()
        _owner, name, path, _timer = entry
        return web.FileResponse(path, headers={
            "Content-Type": export_mime(name),
            "Content-Disposition": f'attachment; filename="{name}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
        })

    async def head(self, request, ticket=None):
        return await self.get(request, ticket)
