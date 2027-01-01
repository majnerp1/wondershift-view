import {layoutChart} from "./analysis-layout.js?v=0.2.11";
import {placeCallouts,paintCallout} from "./marker-layout.js?v=0.2.11";
import {extremeStyle,paintExtreme,markerValue,badgeHeight,markerSize} from "./extreme-markers.js?v=0.2.11";
const exportCounts=new Map(),filenamePreference="wondershift-export-names-v1";
export function rideExportStem(start){
  const d=new Date(start);if(!Number.isFinite(d.getTime()))return "WonderShift";
  const pad=n=>String(n).padStart(2,"0");
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
export function nextExportName(start,kind,ext,storage){
  try{storage??=globalThis.localStorage;}catch{}
  const base=rideExportStem(start)+"_"+kind, key=base+"."+ext;
  let previous=0, saved={};
  try{const parsed=JSON.parse(storage?.getItem(filenamePreference)||"{}");if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))saved=parsed;previous=Number(saved[key])||0;}catch{}
  const n=Math.max(exportCounts.get(key)||0,Number.isSafeInteger(previous)&&previous>0?previous:0)+1;
  exportCounts.delete(key);exportCounts.set(key,n);while(exportCounts.size>128)exportCounts.delete(exportCounts.keys().next().value);
  try{delete saved[key];saved[key]=n;storage?.setItem(filenamePreference,JSON.stringify(Object.fromEntries(Object.entries(saved).slice(-128))));}catch{}
  return base+(n>1?"_"+String(n).padStart(2,"0"):"")+"."+ext;
}
export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000)?.unref?.();
}

// Android WebView nemusí respektovat download atribut. Nativní sdílení
// nabízí původní jméno a MIME bez přepisování koncovky nebo obcházení HA.
export function shareFile(blob,filename,send=false){
  try{
    if(typeof File==="undefined"||!globalThis.navigator?.canShare||!navigator.share)return false;
    const file=new File([blob],filename,{type:blob.type});
    if(!navigator.canShare({files:[file]}))return false;
    return send?navigator.share({files:[file]}):true;
  }catch(e){if(send)throw e;return false;}
}
// Save locally first. Explicit alternatives remain available if a WebView
// discards the filename. The HA route is optional, same-origin and authenticated.
const stagingPath="/api/wondershift_view/export_download";
export const maxStagedBytes=256*1024*1024;
export async function namedHaDownload(hass,blob,filename,origin=globalThis.location?.origin){
  if(!hass?.user?.is_admin||typeof hass.fetchWithAuth!=="function"||!origin||blob.size>maxStagedBytes||!blob.size)
    throw Error("Named HA download unavailable");
  const response=await hass.fetchWithAuth(stagingPath+"?filename="+encodeURIComponent(filename),{
    method:"POST",body:blob,headers:{"Content-Type":blob.type.split(";")[0].trim()}});
  if(!response.ok)throw Error("HTTP "+response.status);
  const {path}=await response.json();
  if(typeof path!=="string"||!/^\/api\/wondershift_view\/export_download\/[0-9a-f]{32}$/.test(path))throw Error("Invalid download path");
  const signed=await hass.callWS({type:"auth/sign_path",path,expires:60});
  const url=new URL(signed.path,origin);
  if(url.origin!==origin||url.pathname!==path||!url.searchParams.has("authSig"))throw Error("Invalid signed download path");
  return url.href;
}
export function downloadOptions(status,blob,filename,hass,t,message=""){
  const action=(label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=fn;status.append(b);return b;};
  download(blob,filename);status.textContent=message+filename+" ";
  const feedback=document.createElement("span");feedback.setAttribute("role","status");
  action(t("Stáhnout znovu","Download again"),()=>download(blob,filename));
  status.append(feedback);
  if(typeof globalThis.showSaveFilePicker==="function"){
    action(t("Uložit jako…","Save as…"),async()=>{try{
      const handle=await globalThis.showSaveFilePicker({suggestedName:filename});
      const writer=await handle.createWritable();await writer.write(blob);await writer.close();
      feedback.textContent=t("Uloženo.","Saved.");
    }catch(e){if(e.name!=="AbortError")feedback.textContent=t("Uložení není dostupné.","Save unavailable.");}});
  }
  if(shareFile(blob,filename)){
    action(t("Sdílet soubor","Share file"),async()=>{try{await shareFile(blob,filename,true);}catch(e){if(e.name!=="AbortError")feedback.textContent=t("Sdílení není dostupné.","Share unavailable.");}});
  }
  if(hass?.user?.is_admin&&typeof hass.fetchWithAuth==="function"&&blob.size>0&&blob.size<=maxStagedBytes){
    const ha=action(t("Stáhnout přes HA","Download via HA"),async()=>{
      ha.disabled=true;feedback.textContent=t("Připravuji dočasné stažení…","Preparing temporary download…");
      try{
        const url=await namedHaDownload(hass,blob,filename);
        // Real HTTP attachment rather than a blob: URL. No access token in the URL.
        const a=document.createElement("a");a.href=url;a.download=filename;a.rel="noreferrer";
        document.body.append(a);a.click();a.remove();
        feedback.textContent=t("Stažení připraveno.","Download ready.");
      }catch{feedback.textContent=t("Stažení přes HA není dostupné. Zkus běžné stažení nebo sdílení.","HA download unavailable. Try normal download or share.");}
      finally{ha.disabled=false;}
    });
    ha.title=t("Volitelné pro Android: soubor se dočasně uloží ve vlastním HA (max. 5 minut), ne do archivu. Limit 256 MB.","Optional for Android: temporary file on your own HA (max 5 min), not in archive. 256 MB limit.");
  }
}

export function exportTrack(format, tracks, samples, title, events=[]) {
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
    return new Blob([JSON.stringify({type: "FeatureCollection", features:[...features,...events.map(e=>{const {point_ref,note_id,lap_time,...properties}=e.properties;return {...e,properties};})]})], {type: "application/geo+json"});
  }
  const escape = value => String(value).replace(/[&<>]/g, char => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"})[char]);
  const waypoints=events.filter(e=>e.geometry?.coordinates?.slice(0,2).every(Number.isFinite)).map(e=>{
    const [lon,lat]=e.geometry.coordinates,p=e.properties;
    return `<wpt lat="${lat}" lon="${lon}">${p.Čas?`<time>${escape(p.Čas)}</time>`:""}<name>${escape(p.kind==="lap"&&p.Hodnota?((p.Název||"LAP")+" · "+p.Hodnota):(p.Název||p.kind))}</name>${p.Poznámka?`<desc>${escape(p.Poznámka)}</desc>`:""}<type>${escape(p.kind)}</type></wpt>`;
  });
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
    ...waypoints,`<trk><name>${escape(title)}</name>`, ...segments, "</trk></gpx>"], {type: "application/gpx+xml"});
}

export function loadImage(url, timeout = 2500) {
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

export async function exportMapImage(map, tracks, markers, summary, print, useLiveTiles = true, locale="cs-CZ") {
  const width = print?.width || map?.getSize().x || 1000;
  const height = print?.height || map?.getSize().y || 600;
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
  let source = locale.startsWith("cs")?"Bez mapového podkladu":"No basemap";
  let logos = [];
  const container = map?.getContainer();
  if (print) {
    for (const base of [print.base]) {
      if (!base) continue;
      try {
        const attribution = document.createElement("div");
        attribution.innerHTML = base.attribution || "";
        const credit = attribution.textContent.trim();
        if (!credit) continue;
        const images = await Promise.all([...attribution.querySelectorAll("img")].map(img => loadImage(img.src)));
        const tried = new Set();
        let loaded = false;
        for (let offset = base.type === "wms" ? 0 : print.detailLevel; offset >= 0; offset--) {
          try {
            const tiles = print.tiles(base, offset);
            const firstUrl = tiles[0]?.url;
            if (!firstUrl || tried.has(firstUrl)) continue;
            tried.add(firstUrl);
            for (let index = 0; index < tiles.length; index += 16) {
              await drawTiles(context, tiles.slice(index, index + 16));
            }
            loaded = true;
            break;
          } catch {
            clear();
          }
        }
        if (!loaded) continue;
        source = credit;
        logos = images;
        break;
      } catch {
        clear();
      }
    }
  } else if (container && map.options.crs?.code === "EPSG:3857") {
    const rect = container.getBoundingClientRect();
    const tiles = [];
    if (useLiveTiles) map.eachLayer(layer => {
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
      if (!useLiveTiles || !attributionText) throw new Error("Chybí uvedení zdroje mapy.");
      logos = await Promise.all([...attribution.querySelectorAll("img")].map(img => loadImage(img.src)));
      await drawTiles(context, tiles);
      source = attributionText;
    } catch {
      clear();
      logos = [];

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
  const point = print?.point || (([lon, lat]) => map ? map.latLngToContainerPoint([lat, lon]) : {
    x: width / 2 + (lon - (bounds[0] + bounds[2]) / 2) * latitudeScale * scale,
    y: height / 2 - (lat - (bounds[1] + bounds[3]) / 2) * scale,
  });
  for (const {points, color} of tracks) {
    context.beginPath();
    points.forEach((coords, i) => {
      const {x, y} = point(coords);
      if (i) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
    if (!print) {
      context.lineWidth = 6;
      context.strokeStyle = "#fff";
      context.stroke();
    }
    context.lineWidth = 3;
    context.strokeStyle = print && !print.useTrackColors ? "#d82129" : color;
    context.stroke();
  }
  let needsLegend=false;
  const custom=markers.filter(m=>extremeStyle(m.properties.kind)),size=print?44:36;
  const customItems=custom.map(m=>({...point(m.geometry.coordinates),w:size,h:badgeHeight(markerValue(m.properties))*size/markerSize}));
  const blocked=markers.filter(m=>!extremeStyle(m.properties.kind)).map(m=>{const {x,y}=point(m.geometry.coordinates);return {x:x-14,y:y-14,w:28,h:28};});
  if(!print&&summary.length){
    context.font="bold 13px sans-serif";
    blocked.push({x:8,y:8,w:Math.min(width-16,Math.max(...summary.map(line=>context.measureText(line).width))+20),h:summary.length*18+10});
  }
  const placements=placeCallouts(customItems,width,height-35,{gap:22,padding:3,blocked});
  let customIndex=0;
  for (const {geometry, properties} of markers) {
    const {x, y} = point(geometry.coordinates);
    const kind = properties.kind;
    const style=extremeStyle(kind);
    if(style){
      const placed=placements[customIndex++];
      if(!placed){needsLegend=true;context.fillStyle=style.color;context.beginPath();context.arc(x,y,2.5,0,Math.PI*2);context.fill();continue;}
      paintCallout(context,placed,style.color,1.5);
      paintExtreme(context,placed.cx,placed.top+size/2,style,size,markerValue(properties));continue;
    }
    const min = kind.startsWith("min_");
    const color = kind === "start" ? "#15803d" : kind === "finish" ? "#b91c1c" :
      min ? "#2563eb" : "#b45309";
    context.fillStyle = "#fff";
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y, 13, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = color;
    const icon = kind === "start" ? "M9 5L19 12L9 19Z" :
      kind === "finish" ? "M4 3H20V15H6V22H4ZM6 5V9H10V5ZM10 9V13H14V9ZM14 5V9H18V5Z" :
      kind.includes("elevation") ? "M2 19L9 8L12 12L15 5L22 19Z" :
      kind.includes("speed") ? "M2 17A10 10 0 0 1 22 17H19A7 7 0 0 0 5 17ZM11 17L17 7L14 17A2 2 0 1 1 11 17Z" :
      "M10 10H14V14H10Z";
    context.save();
    context.translate(x - 9, y - 9);
    context.scale(.75, .75);
    context.fill(new Path2D(icon), "evenodd");
    context.restore();
  }
  if (!print) {
    context.font = "bold 13px sans-serif";
    const summaryWidth = Math.min(width - 16, Math.max(...summary.map(line => context.measureText(line).width)) + 20);
    context.fillStyle = "rgba(227, 239, 249, .88)";
    context.fillRect(8, 8, summaryWidth, summary.length * 18 + 10);
    context.fillStyle = "#14222d";
    summary.forEach((line, i) => context.fillText(line, 18, 26 + i * 18, summaryWidth - 20));
  }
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
  canvas.wondershiftNeedsLegend=needsLegend;return canvas;
}

function jpeg(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error("Obrázek se nepodařilo vytvořit.")), "image/jpeg", .92));
}

async function chartPage(svg, width) {
  // Časovaný graf má vyhrazený pás s hodnotami kurzoru; zachovat jej i v PDF/JPG.
  const size = {width: 640, height: Number(svg.dataset.chartHeight)||190};
  const clone = svg.cloneNode(true);
  clone.setAttribute("width", size.width);
  clone.setAttribute("height", size.height);
  clone.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  clone.style.width = `${size.width}px`;
  clone.style.height = `${size.height}px`;
  // Stejná číselná geometrie jako v detailu, s novou šířkou exportního listu.
  layoutChart(clone,size.width);
  clone.style.cssText += ";color:#14222d;font-family:sans-serif;--primary-color:#0277bd;--divider-color:#d4dce4";
  const markup = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([markup], {type: "image/svg+xml;charset=utf-8"}));
  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round(width * (size.height + 38) / size.width);
    const context = canvas.getContext("2d");
    const ratio = width / size.width;
    context.scale(ratio, ratio);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size.width, size.height + 38);
    context.fillStyle = "#14222d";
    context.font = "bold 14px sans-serif";
    context.fillText(svg.previousElementSibling?.textContent || "", 10, 23, size.width - 20);
    context.drawImage(image, 0, 33, size.width, size.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const A4 = {width: 595, height: 842, margin: 18};

// Každý připravený snímek se vloží jako jedna stránka A4 na výšku.
export async function exportPdf(pages, landscape = false) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [0];
  let length = 0;
  const append = value => {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  };
  const begin = () => {
    offsets.push(length);
    append(`${offsets.length - 1} 0 obj
`);
  };
  const object = value => { begin(); append(value + `
endobj
`); };
  append(`%PDF-1.4
%âãÏÓ
`);
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3*i} 0 R`).join(" ")}] >>`);
  for (const page of pages) {
    const pageId = offsets.length;
    const [w, h] = landscape ? [A4.height, A4.width] : [A4.width, A4.height];
    const {margin} = A4;
    const scale = Math.min((w - 2 * margin) / page.width, (h - 2 * margin) / page.height);
    const pw = page.width * scale;
    const ph = page.height * scale;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im ${pageId+1} 0 R >> >> /Contents ${pageId+2} 0 R >>`);
    const bytes = new Uint8Array(await (await jpeg(page)).arrayBuffer());
    begin();
    append(`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>
stream
`);
    append(bytes);
    append(`
endstream
endobj
`);
    const commands = `q ${pw.toFixed(3)} 0 0 ${ph.toFixed(3)} ${((w-pw)/2).toFixed(3)} ${(h-ph-margin).toFixed(3)} cm /Im Do Q`;
    object(`<< /Length ${commands.length} >>
stream
${commands}
endstream`);
  }
  const xref = length;
  append(`xref
0 ${offsets.length}
0000000000 65535 f 
`);
  offsets.slice(1).forEach(offset => append(`${String(offset).padStart(10, "0")} 00000 n 
`));
  append(`trailer
<< /Size ${offsets.length} /Root 1 0 R >>
startxref
${xref}
%%EOF
`);
  return new Blob(parts, {type: "application/pdf"});
}

function loadReportLogo() {
  const logoUrl = new URL("./export-logo.png", import.meta.url);
  logoUrl.search = new URL(import.meta.url).search;
  return loadImage(logoUrl.href).catch(() => null);
}

async function addReportHeader(mapPage, exportedAt, locale="cs-CZ") {
  const logo = await loadReportLogo();
  const canvas = document.createElement("canvas");
  const scale = Math.max(1, Math.min(3, mapPage.width / 420));
  const header = Math.round(66 * scale);
  canvas.width = mapPage.width;
  canvas.height = mapPage.height + header;
  const context = canvas.getContext("2d");
  context.drawImage(mapPage, 0, header);
  context.scale(scale, scale);
  const width = canvas.width / scale;
  const height = header / scale;
  context.fillStyle = "#edf4f8";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#cddce6";
  context.fillRect(0, height - 1, width, 1);
  if (logo) context.drawImage(logo, 12, 8, 48, 48);
  const left = logo ? 66 : 16;
  const maxWidth = Math.max(1, width - left - 12);
  context.fillStyle = "#163445";
  context.font = "bold 20px sans-serif";
  context.fillText("WonderShift", left, 29, maxWidth);
  context.fillStyle = "#4b6475";
  context.font = "12px sans-serif";
  const date = new Intl.DateTimeFormat(locale, {dateStyle: "long"}).format(exportedAt);
  context.fillText(`${locale.startsWith("cs")?"Exportováno":"Exported"} ${date}`, left, 48, maxWidth);
  return canvas;
}

function stackImages(images, width) {
  const height = image => Math.round(image.height * width / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = images.reduce((sum, image) => sum + height(image), 0);
  const context = canvas.getContext("2d");
  let y = 0;
  for (const image of images) {
    const imageHeight = height(image);
    context.drawImage(image, 0, y, width, imageHeight);
    y += imageHeight;
  }
  return canvas;
}

// Pokud se značky do mapy nevejdou bez překrytí, hodnoty neztratíme:
// připojíme čitelný seznam na samostatný list (nebo pod JPG).
function markerLegendPages(markers,width,landscape=false,locale="cs-CZ"){
  const entries=markers.map(m=>({style:extremeStyle(m.properties.kind),props:m.properties})).filter(m=>m.style);
  const pages=[],height=Math.round(width*(landscape?595/842:842/595)),scale=width/800,row=44;
  const count=Math.max(1,Math.floor((height/scale-65)/row));
  for(let offset=0;offset<entries.length;offset+=count){
    const visible=entries.slice(offset,offset+count),canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=Math.round((65+visible.length*row)*scale);
    const ctx=canvas.getContext("2d");ctx.scale(scale,scale);
    ctx.fillStyle="#fff";ctx.fillRect(0,0,800,canvas.height/scale);
    ctx.fillStyle="#14222d";ctx.font="bold 23px sans-serif";ctx.fillText(locale.startsWith("cs")?"WonderShift · značky":"WonderShift · markers",24,35);
    visible.forEach(({style,props},i)=>{
      const y=65+i*row;paintExtreme(ctx,44,y+17,style,32);
      const v=markerValue(props);ctx.fillStyle=style.color;ctx.font="bold 16px sans-serif";ctx.textAlign="left";
      ctx.fillText(props.Název||style.short,75,y+13,680);
      ctx.fillStyle="#14222d";ctx.font="15px sans-serif";ctx.fillText([v?[v.number,v.unit].filter(Boolean).join(" "):null,props.Čas?new Date(props.Čas).toLocaleString(locale):null].filter(Boolean).join(" · "),75,y+32,680);
    });
    pages.push(canvas);
  }
  return pages;
}
export async function exportRideReport(format, map, tracks, markers, summary, charts, useLiveTiles = true, locale="cs-CZ") {
  const exportedAt = new Date();
  const mapImage = await exportMapImage(map, tracks, markers, summary, undefined, useLiveTiles, locale);
  const mapPage = await addReportHeader(mapImage, exportedAt, locale);
  const width = Math.max(1000, Math.min(1600, mapPage.width));
  const images = [mapPage];
  if(mapImage.wondershiftNeedsLegend)images.push(...markerLegendPages(markers,width,false,locale));
  for (const chart of charts) images.push(await chartPage(chart, width));
  if (format !== "pdf") return jpeg(images.length === 1 ? mapPage : stackImages(images, width));

  const maxHeight = width * (A4.height - 2 * A4.margin) / (A4.width - 2 * A4.margin);
  const pages = [];
  let group = [];
  let height = 0;
  for (const image of images) {
    const imageHeight = Math.round(image.height * width / image.width);
    if (group.length && height + imageHeight > maxHeight) {
      pages.push(stackImages(group, width));
      group = [];
      height = 0;
    }
    group.push(image);
    height += imageHeight;
  }
  pages.push(stackImages(group, width));
  return exportPdf(pages);
}

function project([lon, lat]) {
  const phi = Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI / 180;
  return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2];
}

export async function exportRoutePdf(base, tracks, markers, summary, detailLevel = 0, useTrackColors = false, locale="cs-CZ") {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const coordinates = tracks.flatMap(track => track.points).concat(markers.map(marker => marker.geometry.coordinates));
  for (const coordinatesPair of coordinates) {
    const [x, y] = project(coordinatesPair);
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x);
    bounds[3] = Math.max(bounds[3], y);
  }
  if (!coordinates.length) throw new Error("Trasa je prázdná.");
  const center = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
  const header = 28;
  const layouts = [false, true].map(landscape => {
    const [w, h] = landscape ? [A4.height, A4.width] : [A4.width, A4.height];
    const width = 2 * (w - 2 * A4.margin);
    const height = 2 * (h - 2 * A4.margin) - header;
    const scale = Math.min((width - 72) / Math.max(1e-8, bounds[2] - bounds[0]),
      (height - 100) / Math.max(1e-8, bounds[3] - bounds[1]), 256 * 2 ** 21);
    return {landscape, width, height, scale};
  });
  const {landscape, width, height, scale} = layouts[1].scale > layouts[0].scale ? layouts[1] : layouts[0];
  const left = center[0] * scale - width / 2;
  const top = center[1] * scale - (height - 34) / 2;
  const point = coords => {
    const [x, y] = project(coords);
    return {x: x * scale - left, y: y * scale - top};
  };
  const tiles = (layer, zoomOffset = 0) => {
    const source = new URL(layer.url, document.baseURI);
    if (source.hostname === "tile.openstreetmap.org") return [];
    if (layer.type === "wms") {
      const world = 2 * Math.PI * 6378137;
      const west = (left / scale - 0.5) * world;
      const east = ((left + width) / scale - 0.5) * world;
      const north = (0.5 - top / scale) * world;
      const south = (0.5 - (top + height) / scale) * world;
      const url = new URL(layer.url, document.baseURI);
      const params = {
        SERVICE: "WMS", REQUEST: "GetMap", VERSION: "1.1.1", LAYERS: layer.layers,
        STYLES: "", FORMAT: "image/png", SRS: "EPSG:3857", BBOX: [west, south, east, north].join(","),
        WIDTH: width, HEIGHT: height,
      };
      for (const key of [...url.searchParams.keys()]) {
        if (Object.hasOwn(params, key.toUpperCase())) url.searchParams.delete(key);
      }
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
      return [{url: url.href, x: 0, y: 0, width, height}];
    }
    const z = Math.max(layer.minNativeZoom || 0,
      Math.min(layer.maxNativeZoom || 19, Math.floor(Math.log2(scale / 256)) + zoomOffset));
    const count = 2 ** z;
    const step = scale / count;
    const result = [];
    for (let y = Math.max(0, Math.floor(top / step)); y < count && y * step < top + height; y++) {
      for (let x = Math.floor(left / step); x * step < left + width; x++) {
        const column = ((x % count) + count) % count;
        const url = layer.url.replaceAll("{z}", z).replaceAll("{y}", y)
          .replaceAll("{x}", column).replaceAll("{s}", "a").replaceAll("{r}", "");
        if (url.includes("{") || result.length >= 540) throw new Error("Podklad nelze připravit k tisku.");
        result.push({url, x: x * step - left, y: y * step - top, width: step, height: step});
      }
    }
    return result;
  };
  const mapImage = await exportMapImage(null, tracks, markers, [], {width, height, base, tiles, point, detailLevel, useTrackColors},true,locale);
  const page = document.createElement("canvas");
  page.width = mapImage.width;
  page.height = mapImage.height + 2 * header;
  const context = page.getContext("2d");
  context.scale(2, 2);
  context.fillStyle = "#eaf3f8";
  context.fillRect(0, 0, width, header);
  context.fillStyle = "#14222d";
  context.font = "18px sans-serif";
  const logo = await loadReportLogo();
  if (logo) context.drawImage(logo, 8, 3, 22, 22);
  const textStart = logo ? 36 : 10;
  context.fillText(["WonderShift", ...summary].join("  ·  "), textStart, 20, width - textStart - 10);
  context.drawImage(mapImage, 0, header, width, height);
  return exportPdf([page,...(mapImage.wondershiftNeedsLegend?markerLegendPages(markers,page.width,landscape,locale):[])], landscape);
}
