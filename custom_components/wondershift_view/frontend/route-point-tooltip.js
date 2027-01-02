import {attachGoogleTiles} from "./google-tiles.js?v=0.2.12";
import {placeCallouts} from "./marker-layout.js?v=0.2.12";
import {extremeSvg,markerSize,badgeHeight} from "./extreme-markers.js?v=0.2.12";
function nearLine(points, cursor) {
  for (let index = 0; index < points.length; index++) {
    const start = points[Math.max(0, index - 1)];
    const end = points[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const x = cursor.x - start.x;
    const y = cursor.y - start.y;
    const squaredLength = dx * dx + dy * dy;
    const fraction = squaredLength ? Math.max(0, Math.min(1, (x * dx + y * dy) / squaredLength)) : 0;
    if ((x - fraction * dx) ** 2 + (y - fraction * dy) ** 2 <= 9 ** 2) return true;
  }
  return false;
}

export default function (L, Plugin) {
  return class RoutePointTooltip extends Plugin {
    constructor(map, name, options) {
      super(map, name, options);
      this.points = options.points || [];
      this.extremeMarkers = options.extremeMarkers || [];
      this.markerAnchors=options.anchors||[];
      this.extremeLayers=[];
      this.labels = options.labels || [];
      this.overview = options.overview || [];
      this.google2d=options.google2d;
      this.moreLabel = options.moreLabel || "dalších";
    }

    renderMap() {
      if (this.tooltip) return;
      // Jen explicitně zvolená Google 2D mapa, životní cyklus shodný s pluginem.
      if(this.google2d)this.googleCleanup=attachGoogleTiles(L,this.map,this.google2d);
      this.replayPosition = event => {
        if(!event.detail){this.replayMarker?.remove();this.replayMarker=null;return;}
        if(!this.replayMarker)this.replayMarker=L.circleMarker(event.detail,{radius:8,color:"#fff",weight:2,fillColor:"#e09b32",fillOpacity:1,interactive:false}).addTo(this.map);
        else this.replayMarker.setLatLng(event.detail);
      };
      this.map.getContainer().addEventListener("wondershift-replay-position",this.replayPosition);
      this.map.getContainer().dispatchEvent(new CustomEvent("wondershift-map-ready", {
        bubbles: true, composed: true, detail: this.map,
      }));
      // Kompaktní atribuce pouze na této mapě; neměníme rozměry log poskytovatele.
      const attribution=this.map.getContainer().querySelector?.(".leaflet-control-attribution");
      if(attribution){
        attribution.style.fontSize="10px";attribution.style.lineHeight="1.15";
        attribution.style.padding="1px 3px";attribution.style.maxWidth="100%";
        for(const img of attribution.querySelectorAll("img"))img.style.verticalAlign="middle";
      }
      this.tooltip = L.tooltip({direction: "top", offset: [0, -8]});
      this.layoutExtremes();
      this.map.on("zoomend moveend resize", this.layoutExtremes, this);
      this.map.eachLayer(this.bindLabel, this);
      this.map.on("layeradd", this.onLayerAdded, this);
      this.map.on("mousemove click", this.showPoint, this);
      this.map.on("mouseout movestart zoomstart", this.hidePoint, this);
    }

    /** Odkazová čára končí na původní GPS pozici; posouvá se jen ikona. */
    layoutExtremes() {
      this.extremeLayers.forEach(layer=>layer.remove());this.extremeLayers=[];
      if(!this.extremeMarkers.length)return;
      const map=this.map, size=map.getSize();
      const anchors=this.extremeMarkers.map(item=>map.latLngToContainerPoint([item.lat,item.lon]));
      const blocked=this.markerAnchors.map(([lon,lat])=>{
        const p=map.latLngToContainerPoint([lat,lon]);return {x:p.x-16,y:p.y-16,w:32,h:32};
      });
      const placements=placeCallouts(this.extremeMarkers.map((item,i)=>({...anchors[i],w:markerSize,h:badgeHeight(item.value)})),size.x,size.y,{blocked});
      this.extremeMarkers.forEach((item,index)=>{
        const p=anchors[index],place=placements[index];
        if(p.x<0||p.y<0||p.x>size.x||p.y>size.y)return;
        // Při skutečně přeplněné mapě zůstane značka dostupná alespoň bez kolizního posunu.
        const h=badgeHeight(item.value),cx=place?.cx??p.x,top=place?.top??p.y-h-22;
        const edge=place?.edge??top+h;
        const points=place?.points??[[p.x,p.y],[p.x,edge],[cx,edge]];
        const lines=(place?.leaderPaths||[points]).map(path=>L.polyline(path.map(([x,y])=>map.containerPointToLatLng([x,y])),{color:place?.leaderColor||item.style.color,weight:1.5,interactive:false}).addTo(map));
        const dot=L.circleMarker([item.lat,item.lon],{radius:2.5,color:item.style.color,fillColor:item.style.color,weight:1,fillOpacity:1,interactive:false}).addTo(map);
        const icon=L.divIcon({className:"ws-extreme-marker",html:extremeSvg(item.style,item.value),iconSize:[markerSize,h],iconAnchor:[markerSize/2+p.x-cx,p.y-top]});
        const label=document.createElement("div");label.textContent=item.label;
        const marker=L.marker([item.lat,item.lon],{icon,title:item.label}).addTo(map);
        marker.bindTooltip(label,{direction:"top",offset:[cx-p.x,top-p.y]});
        marker.on("click",()=>marker.openTooltip());
        this.extremeLayers.push(...lines,dot,marker);
      });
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

    showOverview(event) {
      this.projectedOverview ??= this.overview.map(ride => ({
        ...ride,
        lines: ride.lines.map(line => line.map(([lon, lat]) => this.map.latLngToLayerPoint([lat, lon]))),
      }));
      const matches = this.projectedOverview.filter(ride => ride.lines.some(line => nearLine(line, event.layerPoint)));
      if (!matches.length) {
        this.tooltip.remove();
        return;
      }
      const content = document.createElement("div");
      for (const ride of matches.slice(0, 5)) {
        const row = document.createElement("div");
        row.textContent = ride.label;
        content.append(row);
      }
      if (matches.length > 5) {
        const row = document.createElement("div");
        row.textContent = `+ ${matches.length - 5} ${this.moreLabel}`;
        content.append(row);
      }
      this.tooltip.setLatLng(event.latlng).setContent(content).addTo(this.map);
    }

    showPoint(event) {
      if (this.overview.length) {
        this.showOverview(event);
        return;
      }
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
      if(event.type==="click"&&time)this.map.getContainer().dispatchEvent(new CustomEvent("wondershift-seek",{detail:time,bubbles:true,composed:true}));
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
      this.projectedOverview = null;
      this.tooltip?.remove();
    }

    destroy() {
      this.googleCleanup?.();this.googleCleanup=null;
      this.map.getContainer().removeEventListener("wondershift-replay-position",this.replayPosition);
      this.replayMarker?.remove();
      this.extremeLayers.forEach(layer=>layer.remove());this.extremeLayers=[];
      this.map.off("zoomend moveend resize", this.layoutExtremes, this);
      this.map.off("layeradd", this.onLayerAdded, this);
      this.map.off("mousemove click", this.showPoint, this);
      this.map.off("mouseout movestart zoomstart", this.hidePoint, this);
      this.hidePoint();
    }
  };
}
