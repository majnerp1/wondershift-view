"""Ruční načtení jízd přidaných na NAS mimo WonderWheel."""
from homeassistant.components.button import ButtonEntity


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([RefreshButton(entry.runtime_data)])


class RefreshButton(ButtonEntity):
    _attr_name = "WonderShift View obnovit archiv"
    _attr_unique_id = "wondershift_view_refresh"

    def __init__(self, runtime):
        self.runtime = runtime
        self.entity_id = "button.wondershift_view_obnovit_archiv"

    async def async_press(self):
        await self.runtime.refresh()
