"""Zapojení archivu do HA. Přístup na NAS a SQLite běží mimo event loop."""
import asyncio
import logging
from pathlib import Path
from zoneinfo import ZoneInfo

from homeassistant.components import mqtt
from homeassistant.components.http import StaticPathConfig
from homeassistant.exceptions import HomeAssistantError
import voluptuous as vol

from .archive import Archive

DOMAIN = "wondershift_view"
LOGGER = logging.getLogger(__name__)


async def async_setup(hass, config):
    """Zpřístupní kartu a logo z balíčku integrace po každém startu HA."""
    frontend = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"/wondershift-view/{name}", str(frontend / name), False)
        for name in ("wondershift-view-card.js", "wondershift-logo.png")
    ])
    return True


class ArchiveRuntime:
    def __init__(self, hass, archive):
        self.hass = hass
        self.archive = archive
        self.lock = asyncio.Lock()
        self.catalog = None
        self.selected = None

    async def refresh(self):
        async with self.lock:
            try:
                rides, errors = await self.hass.async_add_executor_job(self.archive.scan)
                status = f"Přeskočené soubory: {errors}" if errors else None
            except (OSError, ValueError) as exc:
                LOGGER.warning("Archiv WonderShift nelze obnovit: %s", exc)
                rides = await self.hass.async_add_executor_job(self.archive.list)
                status = "Archiv na NASu je nedostupný."
            self.catalog.update(rides, status)

    async def select(self, call):
        key = call.data["ride_id"]
        async with self.lock:
            try:
                detail = await self.hass.async_add_executor_job(self.archive.detail, key)
            except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
                raise HomeAssistantError("Záznam jízdy nelze načíst.") from exc
            self.selected.update(key, detail)


async def async_setup_entry(hass, entry):
    archive = Archive(entry.data["archive_path"], hass.config.path("wondershift_rides.sqlite"),
                      ZoneInfo(hass.config.time_zone))
    runtime = entry.runtime_data = ArchiveRuntime(hass, archive)
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor", "button"])
    hass.services.async_register(DOMAIN, "select_ride", runtime.select,
                                 schema=vol.Schema({vol.Required("ride_id"): str}))
    if hass.config_entries.async_entries("mqtt"):
        async def on_archive_message(_message):
            # Téma je pouze signál. Cesty získáváme výhradně z místního indexu NASu.
            await runtime.refresh()

        unsubscribe = await mqtt.async_subscribe(
            hass, "wondershift/+/android/archive/last_ride", on_archive_message, qos=1)
        entry.async_on_unload(unsubscribe)
    entry.async_create_background_task(hass, runtime.refresh(), "wondershift_view_scan")
    return True


async def async_unload_entry(hass, entry):
    if not await hass.config_entries.async_unload_platforms(entry, ["sensor", "button"]):
        return False
    hass.services.async_remove(DOMAIN, "select_ride")
    return True
