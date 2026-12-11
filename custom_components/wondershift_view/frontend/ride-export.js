export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function exportTrack(format, tracks, samples, title) {
  const index = new Map();
  for (const sample of samples) {
    const key = `${sample[0]},${sample[1]}`;
    if (!index.has(key)) index.set(key, {samples: [], next: 0});
    index.get(key).samples.push(sample);
  }
  if (format === "geojson") {
    const features = tracks.map(({points}) => ({type: "Feature", properties: {kind: "track"},
      geometry: {type: "LineString", coordinates: points}}));
    for (const [lon, lat, time, can, gps, elevation] of samples) {
      features.push({type: "Feature", properties: {kind: "sample", time,
        moto: {SPEED_KMH: can}, gps: {gps_speed_mps: gps == null ? null : gps / 3.6}},
        geometry: {type: "Point", coordinates: elevation == null ? [lon, lat] : [lon, lat, elevation]}});
    }
    return new Blob([JSON.stringify({type: "FeatureCollection", features})], {type: "application/geo+json"});
  }
  const escape = value => String(value).replace(/[&<>]/g, char => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"})[char]);
  const segments = tracks.map(({points}) => "<trkseg>" + points.map(([lon, lat]) => {
    const series = index.get(`${lon},${lat}`);
    const [, , time, can, gps, elevation] = series?.samples[series.next++] || [];
    const data = [[can, "canSpeedKmh"], [gps, "gpsSpeedKmh"]].filter(([value]) => Number.isFinite(value));
    const extensions = data.length ? "<extensions>" + data.map(([value, tag]) =>
      `<ws:${tag}>${value}</ws:${tag}>`).join("") + "</extensions>" : "";
    return `<trkpt lat="${lat}" lon="${lon}">${Number.isFinite(elevation) ? `<ele>${elevation}</ele>` : ""}${time ? `<time>${escape(time)}</time>` : ""}${extensions}</trkpt>`;
  }).join("") + "</trkseg>");
  return new Blob(['<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="WonderShift View" xmlns="http://www.topografix.com/GPX/1/1" xmlns:ws="urn:wondershift:track:1">',
    `<trk><name>${escape(title)}</name>`, ...segments, "</trk></gpx>"], {type: "application/gpx+xml"});
}

function loadImage(url, timeout = 2500) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => reject(new Error("Čas načtení vypršel.")), timeout);
    image.crossOrigin = "anonymous";
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = () => { clearTimeout(timer); reject(new Error("Obrázek nelze načíst.")); };
    image.src = url;
  });
}

async function drawTiles(context, tiles) {
  if (!tiles.length) throw new Error("Podklad nemá dlaždice.");
  const images = await Promise.all(tiles.map(tile => loadImage(tile.url)));
  tiles.forEach(({x, y, width, height}, i) => context.drawImage(images[i], x, y, width, height));
}

export async function exportMapImage(map, tracks, markers, distance) {
  const width = map?.getSize().x || 1000;
  const height = map?.getSize().y || 600;
  const zoom = map?.getZoom();
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const context = canvas.getContext("2d");
  context.scale(2, 2);
  const clear = () => {
    context.fillStyle = "#edf2f5";
    context.fillRect(0, 0, width, height);
  };
  clear();
  let source = "Bez mapového podkladu";
  let logos = [];
  const container = map?.getContainer();
  if (container && map.options.crs?.code === "EPSG:3857") {
    const rect = container.getBoundingClientRect();
    const tiles = [];
    map.eachLayer(layer => {
      if (typeof layer.getTileUrl !== "function") return;
      for (const tile of layer.getContainer()?.querySelectorAll("img.leaflet-tile-loaded") || []) {
        const bounds = tile.getBoundingClientRect();
        if (bounds.width > 0 && bounds.right > rect.left && bounds.left < rect.right &&
          bounds.bottom > rect.top && bounds.top < rect.bottom) {
          tiles.push({url: tile.currentSrc || tile.src, x: bounds.left - rect.left, y: bounds.top - rect.top,
            width: bounds.width, height: bounds.height});
        }
      }
    });
    const attribution = container.querySelector(".leaflet-control-attribution");
    try {
      const attributionText = attribution?.textContent.trim();
      if (!attributionText) throw new Error("Chybí uvedení zdroje mapy.");
      logos = await Promise.all([...attribution.querySelectorAll("img")].map(img => loadImage(img.src)));
      await drawTiles(context, tiles);
      source = attributionText;
    } catch {
      clear();
      logos = [];
      const level = Math.max(0, Math.min(19, Math.floor(zoom)));
      const ratio = map.getZoomScale(zoom, level);
      const origin = map.getPixelBounds().min.divideBy(ratio);
      const span = 2 ** level;
      const osmTiles = [];
      for (let y = Math.max(0, Math.floor(origin.y / 256)); y < span && y * 256 < origin.y + height / ratio; y++) {
        for (let x = Math.floor(origin.x / 256); x * 256 < origin.x + width / ratio; x++) {
          osmTiles.push({url: `https://tile.openstreetmap.org/${level}/${((x % span) + span) % span}/${y}.png`,
            x: (x * 256 - origin.x) * ratio, y: (y * 256 - origin.y) * ratio,
            width: 256 * ratio, height: 256 * ratio});
        }
      }
      try {
        await drawTiles(context, osmTiles);
        source = "© OpenStreetMap contributors";
      } catch {
        clear();
      }
    }
  }
  const allPoints = tracks.flatMap(track => track.points).concat(markers.map(marker => marker.geometry.coordinates));
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lon, lat] of allPoints) {
    bounds[0] = Math.min(bounds[0], lon);
    bounds[1] = Math.min(bounds[1], lat);
    bounds[2] = Math.max(bounds[2], lon);
    bounds[3] = Math.max(bounds[3], lat);
  }
  const latitudeScale = Math.max(0.05, Math.cos((bounds[1] + bounds[3]) * Math.PI / 360));
  const scale = Math.min((width - 64) / Math.max(1e-8, (bounds[2] - bounds[0]) * latitudeScale),
    (height - 88) / Math.max(1e-8, bounds[3] - bounds[1]));
  const point = ([lon, lat]) => map ? map.latLngToContainerPoint([lat, lon]) : {
    x: width / 2 + (lon - (bounds[0] + bounds[2]) / 2) * latitudeScale * scale,
    y: height / 2 - (lat - (bounds[1] + bounds[3]) / 2) * scale,
  };
  for (const {points, color} of tracks) {
    context.beginPath();
    points.forEach((coords, i) => {
      const {x, y} = point(coords);
      if (i) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
    context.lineWidth = 6;
    context.strokeStyle = "#fff";
    context.stroke();
    context.lineWidth = 3;
    context.strokeStyle = color;
    context.stroke();
  }
  context.font = "bold 12px sans-serif";
  for (const {geometry, properties} of markers) {
    const {x, y} = point(geometry.coordinates);
    const start = properties.kind === "start";
    const finish = properties.kind === "finish";
    context.fillStyle = start ? "#15803d" : finish ? "#b91c1c" : "#23598a";
    const symbol = start ? "▶" : finish ? "⚑" : properties.kind.startsWith("min_") ? "↓" :
      properties.kind.startsWith("max_") ? "↑" : "";
    const label = [symbol, [properties.Název, properties.Hodnota].filter(Boolean).join(" · ")]
      .filter(Boolean).join(" ");
    const size = context.measureText(label).width + 12;
    context.fillRect(x - size / 2, y - 24, size, 18);
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#fff";
    context.fillText(label, x - size / 2 + 6, y - 11);
  }
  context.font = "bold 14px sans-serif";
  context.fillStyle = "#fff";
  context.fillRect(8, 8, context.measureText(distance).width + 16, 26);
  context.fillStyle = "#14222d";
  context.fillText(distance, 16, 26);
  context.font = "11px sans-serif";
  const logoWidth = logos.reduce((total, image) => total + 30 * image.width / image.height + 6, 0);
  const footerWidth = Math.min(width, logoWidth + context.measureText(source).width + 12);
  let left = width - footerWidth + 5;
  context.fillStyle = "#fff";
  context.fillRect(width - footerWidth, height - 34, footerWidth, 34);
  for (const image of logos) {
    const logoSize = 30 * image.width / image.height;
    context.drawImage(image, left, height - 32, logoSize, 30);
    left += logoSize + 6;
  }
  context.fillStyle = "#14222d";
  context.fillText(source, left, height - 12, Math.max(1, width - left - 4));
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error("JPG se nepodařilo vytvořit.")), "image/jpeg", 0.92));
}
