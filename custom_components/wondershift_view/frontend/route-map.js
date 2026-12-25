import {extremeStyle,extremeSvg} from "./extreme-markers.js?v=0.1.58";
// Přehled a analýza sdílejí výpočet výřezu i mapové podklady.
export function rideColor(id) {
  let hash = 0;
  for (const char of id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return `hsl(${(hash >>> 0) % 360} 75% 40%)`;
}

function project([lon, lat], origin) {
  const phi = Math.max(-85.051, Math.min(85.051, lat)) * Math.PI / 180;
  return [origin + ((lon - origin + 540) % 360) - 180, Math.log(Math.tan(Math.PI / 4 + phi / 2))];
}

const resizeObservers = new WeakMap();

export function renderRouteMap(host, tracks, markers = []) {
  resizeObservers.get(host)?.disconnect();
  const first = tracks[0]?.points[0] || markers[0]?.geometry.coordinates;
  if (!first) {
    host.textContent = "Pro toto období nejsou dostupné trasy.";
    return;
  }
  const points = tracks.flatMap(track => track.points).concat(markers.map(marker => marker.geometry.coordinates));
  const origin = first[0];
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const point of points) {
    const [lon, mercator] = project(point, origin);
    bounds[0] = Math.min(bounds[0], lon);
    bounds[1] = Math.min(bounds[1], mercator);
    bounds[2] = Math.max(bounds[2], lon);
    bounds[3] = Math.max(bounds[3], mercator);
  }
  host.replaceChildren();
  Object.assign(host.style, {position: "relative", height: "260px", overflow: "hidden", borderRadius: "8px",
    background: "var(--secondary-background-color,#ececec)"});
  host.setAttribute("role", "group");
  host.setAttribute("aria-label", markers.length ? "Trasa jízdy" : "Trasy jízd v období");
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;inset:0;touch-action:none;cursor:grab;user-select:none";
  host.append(layer);
  const attribution = document.createElement("a");
  attribution.textContent = "© OpenStreetMap";
  attribution.href = "https://www.openstreetmap.org/copyright";
  attribution.target = "_blank";
  attribution.rel = "noopener";
  attribution.style.cssText = "position:absolute;bottom:0;right:0;background:white;color:#222;font-size:11px;padding:2px 4px";
  host.append(attribution);
  let adjustment = 0;
  let offsetX = 0;
  let offsetY = 0;
  let worldSize = 1;
  let drag;
  layer.onpointerdown = event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
    layer.setPointerCapture(event.pointerId);
    layer.style.cursor = "grabbing";
  };
  layer.ondragstart = event => event.preventDefault();
  layer.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    layer.style.transform = `translate(${event.clientX - drag.x}px, ${event.clientY - drag.y}px)`;
  };
  layer.onpointerup = layer.onpointercancel = layer.onlostpointercapture = event => {
    if (drag?.id !== event.pointerId) return;
    if (event.type === "pointerup") {
      offsetX -= (event.clientX - drag.x) / worldSize;
      offsetY -= (event.clientY - drag.y) / worldSize;
    }
    drag = undefined;
    layer.style.transform = "";
    layer.style.cursor = "grab";
    draw();
  };
  const controls = document.createElement("div");
  controls.style.cssText = "position:absolute;top:6px;left:6px;display:flex;gap:4px";
  for (const [label, title, delta] of [["+", "Přiblížit", 1], ["−", "Oddálit", -1], ["⛶", "Přizpůsobit trasám", 0]]) {
    const button = document.createElement("button");
    button.textContent = label;
    button.title = title;
    button.setAttribute("aria-label", title);
    button.onclick = () => { adjustment = delta ? Math.max(-4, Math.min(4, adjustment + delta)) : 0;
      if (!delta) offsetX = offsetY = 0;
      draw();
    };
    controls.append(button);
  }
  host.append(controls);

  function draw() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    layer.replaceChildren();
    const dx = (bounds[2] - bounds[0]) / 360;
    const dy = (bounds[3] - bounds[1]) / (2 * Math.PI);
    const fit = Math.floor(Math.log2(Math.min(
      Math.max(1, width - 72) / (256 * Math.max(dx, 1e-7)),
      Math.max(1, height - 72) / (256 * Math.max(dy, 1e-7)))));
    const zoom = Math.max(0, Math.min(19, Math.min(17, fit) + adjustment));
    const tileCount = 2 ** zoom;
    const world = worldSize = 256 * tileCount;
    const left = world * ((bounds[0] + bounds[2]) / 720 + .5 + offsetX) - width / 2;
    const top = world * (.5 - (bounds[1] + bounds[3]) / (4 * Math.PI) + offsetY) - height / 2;
    for (let y = Math.max(0, Math.floor(top / 256)); y < tileCount && y * 256 < top + height; y++) {
      for (let x = Math.floor(left / 256); x * 256 < left + width; x++) {
        const image = document.createElement("img");
        image.alt = "";
        image.src = `https://tile.openstreetmap.org/${zoom}/${((x % tileCount) + tileCount) % tileCount}/${y}.png`;
        image.style.cssText = `position:absolute;width:256px;height:256px;left:${x * 256 - left}px;top:${y * 256 - top}px`;
        layer.append(image);
      }
    }
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    const screen = point => {
      const [lon, mercator] = project(point, origin);
      return [world * (lon / 360 + .5) - left, world * (.5 - mercator / (2 * Math.PI)) - top];
    };
    for (const {points: line, color} of tracks) {
      const path = document.createElementNS(svgNS, "polyline");
      path.setAttribute("points", line.map(point => screen(point).map(n => n.toFixed(1)).join(",")).join(" "));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", "3");
      path.setAttribute("stroke-linejoin", "round");
      svg.append(path);
    }
    layer.append(svg);
    const limits = markers.map(marker => screen(marker.geometry.coordinates));
    const overlap = limits.length === 2 && Math.hypot(limits[0][0] - limits[1][0], limits[0][1] - limits[1][1]) < 55;
    markers.forEach((marker, index) => {
      const [x, y] = limits[index];
      const style=extremeStyle(marker.properties.kind);
      if(style){const badge=document.createElement("span");badge.style.cssText=`position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%)`;badge.innerHTML=extremeSvg(style);badge.title=[marker.properties.Název,marker.properties.Hodnota].filter(Boolean).join(" · ");layer.append(badge);return;}
      const start = marker.properties.kind === "start";
      const label = document.createElement("span");
      const finish = marker.properties.kind === "finish";
      const color = start ? "#236b42" : finish ? "#a12636" : "#415898";
      label.textContent = marker.properties.Název || marker.properties.kind;
      if (marker.properties.Hodnota) label.textContent += ` · ${marker.properties.Hodnota}`;
      label.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,${overlap && !start ? "10%" : "-110%"});background:${color};color:white;padding:2px 6px;border-radius:4px;font-size:12px`;
      layer.append(label);
      const pin = document.createElementNS(svgNS, "circle");
      pin.setAttribute("cx", x);
      pin.setAttribute("cy", y);
      pin.setAttribute("r", "4");
      pin.setAttribute("fill", color);
      pin.setAttribute("stroke", "#fff");
      svg.append(pin);
    });
  }
  draw();
  // Pozorujeme pouze mapu, která je stále součástí karty.
  let width = host.clientWidth;
  const observer = new ResizeObserver(() => {
    if (!host.isConnected) return observer.disconnect();
    if (width !== host.clientWidth) {
      width = host.clientWidth;
      draw();
    }
  });
  observer.observe(host);
  resizeObservers.set(host, observer);
}
