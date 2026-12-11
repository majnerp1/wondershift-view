"""Výběr připojené složky NASu v rozhraní HA."""
from pathlib import Path

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow

from . import DOMAIN


class ArchiveConfigFlow(ConfigFlow, domain=DOMAIN):
    async def async_step_user(self, user_input=None):
        errors = {}
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            folder = Path(user_input["archive_path"].strip())
            if folder.is_absolute() and await self.hass.async_add_executor_job(folder.is_dir):
                return self.async_create_entry(title="WonderShift View",
                                               data={"archive_path": str(folder)})
            errors["archive_path"] = "invalid_path"
        return self.async_show_form(
            step_id="user", errors=errors,
            data_schema=vol.Schema({vol.Required("archive_path", default="/media/wonderwheel/rides"): str}),
        )
