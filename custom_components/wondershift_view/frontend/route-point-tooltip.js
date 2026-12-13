export default function (L, Plugin) {
  return class RoutePointTooltip extends Plugin {
    constructor(map, name, options) {
      super(map, name, options);
      this.points = options.points;
      this.labels = options.labels || [];
    }

    renderMap() {
      if (this.tooltip) return;
      this.map.getContainer().dispatchEvent(new CustomEvent("wondershift-map-ready", {
        bubbles: true, composed: true, detail: this.map,
      }));
      this.tooltip = L.tooltip({direction: "top", offset: [0, -8]});
      this.map.eachLayer(this.bindLabel, this);
      this.map.on("layeradd", this.onLayerAdded, this);
      this.map.on("mousemove click", this.showPoint, this);
      this.map.on("mouseout movestart zoomstart", this.hidePoint, this);
    }

    onLayerAdded(event) {
      this.bindLabel(event.layer);
    }

    bindLabel(layer) {
      if (!(layer instanceof L.Marker) || layer.getTooltip()) return;
      const position = layer.getLatLng();
      const match = this.labels.find(([lon, lat]) => position.equals([lat, lon], 1e-8));
      if (!match) return;
      const content = document.createElement("div");
      content.textContent = match[2].join(" · ");
      layer.bindTooltip(content, {direction: "top"});
      layer.on("click", () => layer.openTooltip());
    }

    showPoint(event) {
      if (!this.projected) {
        this.projected = this.points.map(([lon, lat]) => this.map.latLngToLayerPoint([lat, lon]));
      }
      let bestDistance = 14 ** 2;
      let bestIndex = -1;
      for (let i = 0; i < this.projected.length; i++) {
        const point = this.projected[i];
        const distance = (point.x - event.layerPoint.x) ** 2 + (point.y - event.layerPoint.y) ** 2;
        if (distance < bestDistance) {
          bestIndex = i;
          bestDistance = distance;
        }
      }
      if (bestIndex < 0) {
        this.tooltip.remove();
        return;
      }
      const [lon, lat, time, canSpeed, gpsSpeed, height, editorPoint] = this.points[bestIndex];
      const content = document.createElement("div");
      const lines = [];
      if (editorPoint) {
        const [ride, segment, point] = editorPoint;
        if (ride) lines.push(ride);
        lines.push(`Segment ${segment} · bod ${point}`);
      }
      if (time) lines.push(new Date(time).toLocaleString("cs-CZ"));
      if (Number.isFinite(canSpeed)) lines.push(`CAN: ${Math.round(canSpeed)} km/h`);
      if (Number.isFinite(gpsSpeed)) lines.push(`GPS: ${Math.round(gpsSpeed)} km/h`);
      if (Number.isFinite(height)) lines.push(`Výška: ${Math.round(height)} m`);
      for (const line of lines.length ? lines : [`${lat.toFixed(5)}, ${lon.toFixed(5)}`]) {
        const row = document.createElement("div");
        row.textContent = line;
        content.append(row);
      }
      this.tooltip.setLatLng([lat, lon]).setContent(content).addTo(this.map);
    }

    hidePoint() {
      this.projected = null;
      this.tooltip?.remove();
    }

    destroy() {
      this.map.off("layeradd", this.onLayerAdded, this);
      this.map.off("mousemove click", this.showPoint, this);
      this.map.off("mouseout movestart zoomstart", this.hidePoint, this);
      this.hidePoint();
    }
  };
}
