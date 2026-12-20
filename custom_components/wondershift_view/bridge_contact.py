"""Poslední skutečně přijatý systémový MQTT vzorek Bridge.

Nepoužívá retained zprávu, poslední změnu hodnoty ani data přeposlaná
Control. Původní MQTT entity spravuje HA, zde vzniká jen chybějící čas.
"""
import re
from homeassistant.components import mqtt
from homeassistant.components.sensor import RestoreSensor, SensorDeviceClass
from homeassistant.const import EntityCategory
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.util import dt as dt_util

PREFIX = "wondershift_view_bridge_contact_"
SYSTEM_TOPIC = re.compile(r"wondershift/([0-9a-f]{12})/system")

def bridge_identity(topic, payload, retained=False):
    """Accept full MAC and known system format only; never infer old short MAC."""
    match = SYSTEM_TOPIC.fullmatch(topic)
    if retained or not match or not isinstance(payload, str):
        return None
    if not re.search(r"(?:^|;)FW=[^;]+", payload):
        return None
    if not re.search(r"(?:^|;)UPTIME_S=\d+(?:;|$)", payload):
        return None
    return match[1]

class BridgeContact(RestoreSensor):
    _attr_has_entity_name = True
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_should_poll = False
    _attr_translation_key = "bridge_contact"
    _attr_native_value = None

    def __init__(self, mac):
        self._ready = False
        self._attr_unique_id = PREFIX + mac
        # Shodná identita jako firmware MQTT discovery, nikoli nová kopie zařízení.
        self._attr_device_info = DeviceInfo(
            identifiers={("mqtt", "wondershift-" + mac)},
            name="WonderShift Bridge " + mac,
        )

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        previous = await self.async_get_last_sensor_data()
        # Zpráva mohla dorazit již během zakládání entity.
        if self._attr_native_value is None and previous:
            value = previous.native_value
            if isinstance(value, str):
                value = dt_util.parse_datetime(value)
            if value is not None and getattr(value, "tzinfo", None):
                self._attr_native_value = value
        self._ready = True

    async def async_will_remove_from_hass(self):
        self._ready = False
        await super().async_will_remove_from_hass()

    @callback
    def heard(self):
        self._attr_native_value = dt_util.utcnow()
        if self._ready and getattr(self, "hass", None) is not None:
            self.async_write_ha_state()

async def async_setup_contacts(hass, entry, async_add_entities):
    """Obnoví známé kontakty a přidá senzory po přijetí nové plné identity."""
    sensors = {}
    registry = er.async_get(hass)
    for existing in er.async_entries_for_config_entry(registry, entry.entry_id):
        unique = existing.unique_id
        if not unique.startswith(PREFIX):
            continue
        mac = unique.removeprefix(PREFIX)
        if re.fullmatch(r"[a-f0-9]{12}", mac):
            sensors[mac] = BridgeContact(mac)
    if sensors:
        async_add_entities(list(sensors.values()))
    if not hass.config_entries.async_entries("mqtt"):
        return

    @callback
    def received(message):
        mac = bridge_identity(message.topic, message.payload, getattr(message, "retain", False))
        if not mac:
            return
        if mac not in sensors:
            sensor = sensors[mac] = BridgeContact(mac)
            # Před přidáním uložíme vzorek, aby se neztratil první živý kontakt.
            sensor.heard()
            async_add_entities([sensor])
        else:
            sensors[mac].heard()

    unsubscribe = await mqtt.async_subscribe(hass, "wondershift/+/system", received, qos=1)
    entry.async_on_unload(unsubscribe)
