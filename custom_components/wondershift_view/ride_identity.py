"""Volitelná identita jízdy, nezávislá na formátu a výpočtu trasy.

Control 0.3.26 zapisuje VIN/VIN_SOURCE jako řídké značky v esp.
Nezaměňujeme VIN za MAC, nezískáváme identitu aktuálního Bridge a
nevymýšlíme značku ani model. Více hodnot v jednom souboru zůstává více hodnot.
"""
import re

WW = "{urn:bmw-wonderwheel:ride:1}"

class RideIdentity:
    def __init__(self):
        self.vins = set()
        self.sources = set()
        self.names = set()
        self.identifiers = set()

    def observe(self, data):
        if not isinstance(data, dict):
            return
        vin = data.get("VIN", data.get("vin"))
        if isinstance(vin, str):
            vin = vin.strip().upper()
            if re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}|[A-HJ-NPR-Z0-9]{3}[0-9]{4}", vin):
                self.vins.add(vin)
        for key in ("BRIDGE_MAC","bridge_mac"):
            value = data.get(key)
            if isinstance(value,str):
                value = re.sub(r"[:-]","",value.strip()).lower()
                if re.fullmatch(r"[0-9a-f]{12}",value):
                    self.identifiers.add(value)
        source = data.get("VIN_SOURCE", data.get("vin_source"))
        if source in ("CAN", "SIMULATOR"):
            self.sources.add(source)
        name = data.get("vehicle_name")
        if isinstance(name, str) and 0 < len(name.strip()) <= 120:
            self.names.add(name.strip())

    def geojson(self, data):
        # Pouze explicitní metadata exportu; žádné odvozování ze jména souboru.
        self.observe(data.get("properties"))
        for item in data.get("features", []):
            props = item.get("properties") or {}
            self.observe(props)
            self.observe(props.get("esp"))

    def gpx(self, root):
        for sample in root.iter(WW + "s"):
            # Skupina esp pochází ze SYSTEM charakteristiky Bridge.
            fields = {}
            for v in sample.findall(WW + "v"):
                if v.get("g") == "esp":
                    key = v.get("id")
                    if key in ("VIN", "VIN_SOURCE", "vehicle_name", "BRIDGE_MAC", "bridge_mac"):
                        fields[key] = v.text
            self.observe(fields)

    def summary(self):
        # Prázdné klíče se nepřidávají: ostatní GPX/GeoJSON zůstanou jako dosud.
        return {key: sorted(items) for key, items in (
            ("vehicle_vins",self.vins),("vin_sources",self.sources),
            ("vehicle_names",self.names),("source_identifiers",self.identifiers),
        ) if items}
