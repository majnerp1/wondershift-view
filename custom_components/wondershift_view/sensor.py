"""Stálé entity pro seznam jízd a mapová data právě vybrané jízdy."""
from homeassistant.components.sensor import SensorEntity
from .bridge_contact import async_setup_contacts


async def async_setup_entry(hass, entry, async_add_entities):
    runtime = entry.runtime_data
    runtime.catalog = CatalogSensor()
    runtime.catalog.set_profiles(runtime.profiles)
    runtime.selected = SelectedSensor()
    async_add_entities([runtime.catalog, runtime.selected])
    await async_setup_contacts(hass, entry, async_add_entities)


class CatalogSensor(SensorEntity):
    _attr_name = "WonderShift View kniha jízd"
    _attr_unique_id = "wondershift_view_catalog"
    _attr_should_poll = False
    _attr_native_value = 0
    _unrecorded_attributes = frozenset({"rides","vehicle_profiles"})

    def __init__(self):
        self.entity_id = "sensor.wondershift_view_kniha_jizd"

    def update(self, rides, status):
        self._attr_native_value = len(rides)
        self._attr_extra_state_attributes = {"rides": rides, "archive_status": status,
            "vehicle_profiles": getattr(self,"profiles",{"profiles":[],"overrides":{}})}
        if getattr(self, "hass", None) is not None:
            self.async_write_ha_state()


    def set_profiles(self,data):
        self.profiles=data
        self._attr_extra_state_attributes={**(getattr(self,"_attr_extra_state_attributes",None) or {}),"vehicle_profiles":data}
        if getattr(self,"hass",None) is not None:
            self.async_write_ha_state()


class SelectedSensor(SensorEntity):
    _attr_name = "WonderShift View vybraná jízda"
    _attr_unique_id = "wondershift_view_selected"
    _attr_should_poll = False
    _unrecorded_attributes = frozenset({"map_geojson", "charts", "route_points", "parameters", "parameter_series"})

    def __init__(self):
        self.entity_id = "sensor.wondershift_view_vybrana_jizda"

    def update(self, key, detail):
        self._attr_native_value = key
        self._attr_extra_state_attributes = detail
        if getattr(self, "hass", None) is not None:
            self.async_write_ha_state()
