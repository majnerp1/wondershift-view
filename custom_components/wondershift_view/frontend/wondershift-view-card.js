import {googleInfo,blankTile} from "./google-tiles.js?v=0.2.12";
import {timedRoute,distanceTimeline,advanceReplay} from "./replay-scenes.js?v=0.2.12";
import {groupedParameters,niceAxis,chartDistance,layoutChart,positionChartCursor,routeColors,routeColor} from "./analysis-layout.js?v=0.2.12";
import {customMarkerKind,extremeStyle,eventKey,markerValue,eventKinds,pairLapNotes,mergeLapMarkers} from "./extreme-markers.js?v=0.2.12";
import {categoryLabel,unknownSportKey,sportLabel,legacySportKey} from "./activity-labels.js?v=0.2.12";
import {settingsRequest,mapSources,settingsPanel,linksPanel} from "./view-settings.js?v=0.2.12";
import {profileData, resolveProfile} from "./vehicle-profiles.js?v=0.2.12";
import { downloadOptions, nextExportName, exportTrack, exportRideReport, exportRoutePdf } from "./ride-export.js?v=0.2.12";
import { rideColor } from "./route-map.js?v=0.2.12";

const UI_EN={"Období":"Period","Celkem":"All time","Rok":"Year","Měsíc":"Month","Týden":"Week","Den":"Day","Bez časových značek":"No timestamps","Obnovit archiv":"Refresh archive","Žádné neukončené jízdy.":"No unfinished rides.","Odstranit použité Live části":"Remove used Live segments","Obnovit jízdu":"Recover ride","Všechny kategorie":"All categories","Bez kategorie":"No category","Všechny motocykly":"All motorcycles","Bez VIN":"No VIN","Filtry jízd":"Ride filters","Datum":"Date","Délka (km)":"Distance (km)","Doba (min)":"Duration (min)","Vymazat filtry":"Clear filters","Na mapu vše z filtru":"Show all filtered rides","Na mapu nic":"Clear map selection","Žádné jízdy neodpovídají filtru.":"No matching rides.","Zpět do knihy jízd":"Back to ride log","Vyber jízdu v knize jízd.":"Select a ride in the ride log.","Vrátit úpravu":"Undo edit","Mapový podklad ":"Basemap ","Detail podkladu A4 ":"A4 map detail ","Běžný":"Normal","Mapa A4 · PDF":"A4 map · PDF","Od":"From","Do":"To","Nadmořská výška":"Elevation","Kniha jízd":"Ride log","Zobrazit na mapě":"Show on map","Upravená":"Edited","Zrušit":"Cancel","Uložit":"Save","Název":"Name","Rozdělit":"Split","Sloučit":"Merge","Grafy":"Charts","Značky na mapě":"Map markers","Start":"Start","Cíl":"Finish","Největší náklon":"Maximum lean","Zásah ABS":"ABS intervention","Název ":"Name ","Zdrojová jízda ":"Source ride ","Přidat celou jízdu":"Add whole ride","Přidat úsek":"Add section","Náhled":"Preview","Náhled zdrojové jízdy":"Source ride preview"};

/** Kniha jízd, mapy a grafy pro dashboard HA. */
class WonderShiftViewCard extends HTMLElement {
  t(cs,en) { return (this._hass?.language || this._hass?.locale?.language || "cs").startsWith("cs") ? cs : en; }
  setConfig(config) {
    this.disposeReplays();
    this.pendingReplayRefresh=false;this.pendingSettingsRefresh=false;
    this.config = config;
    if (!this.shadowRoot) this.attachShadow({mode: "open"});
    this.seen = false;
    this.shadowRoot.innerHTML = `
      <style>
        .body { padding: 16px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .brand { display: flex; align-items: center; gap: 12px; padding: 16px 16px 0; font-size: 20px; }
        .filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .map-controls { display: flex; align-items: end; gap: 8px; }
        .map-controls label { display: grid; min-width: 0; gap: 4px; flex:1; }
        .map-controls select { max-width: 100%; }
        .map-controls a { flex-shrink: 0; padding-block: 8px; }
        /* Kniha jízd i Analýza: společná šířka podkladu; barvy jen v Analýze. */
        /* Explicitní nulová minima zabrání, aby dlouhé nativní selecty nebo
           radiogroup určovaly šířku implicitního grid sloupce na mobilu. */
        .analysis-map, .analysis-map-controls { min-width:0; width:100%; max-width:100%; box-sizing:border-box; }
        .analysis-map-controls { display:grid; grid-template-columns:minmax(0,1fr); gap:4px; }
        .analysis-map-header { display:flex; flex-wrap:wrap; min-width:0; align-items:center; justify-content:flex-start; gap:4px 12px; }
        .route-colors { display:inline-flex; flex-wrap:wrap; min-width:0; max-width:100%; align-items:center; gap:4px; }
        .route-colors label { display:inline-flex; flex-direction:row; align-items:center; gap:2px; flex:none; }
        .route-colors input { margin:0; padding:0; }
        .route-swatch { display:inline-block; width:13px; height:13px; border-radius:2px; border:1px solid var(--divider-color,#aaa); }
        .analysis-map-controls .map-controls { min-width:0; width:100%; }
        .analysis-map-controls .map-controls select { flex:1 1 0; width:0; min-width:0; max-width:100%; box-sizing:border-box; }
        .analysis-export summary { cursor:pointer; }
        .analysis-export .filters { padding-top:8px; }
        .analysis-axis { display:flex; align-items:center; flex-wrap:wrap; gap:6px; padding-top:8px; }
        .analysis-axis select { max-width:100%; min-width:0; }
        /* Dva řádky Replay: co nejdelší slider, čas v pevném místě nad ním,
           režim a 3D vedle sebe; při nedostatku místa se druhý řádek zalomí. */
        .replay-controls { display:grid; grid-template-columns:minmax(0,1fr); gap:8px; min-width:0; }
        .replay-row { display:flex; min-width:0; align-items:center; gap:8px; }
        .replay-row button { flex:none; white-space:nowrap; }
        .replay-play { width:5.5rem; box-sizing:border-box; }
        .replay-seek { flex:1 1 0; min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:1px; }
        .replay-seek input[type="range"] { width:100%; min-width:0; box-sizing:border-box; padding:0; margin:0; }
        .replay-clock { justify-self:center; font-size:11px; line-height:1.25; min-width:8ch; text-align:center; font-variant-numeric:tabular-nums; background:#fff0d6; color:#151515; padding:1px 5px; border-radius:3px; }
        .replay-mode { flex-wrap:wrap; }
        .replay-mode select { flex:1 1 10rem; width:0; min-width:0; max-width:100%; box-sizing:border-box; }
        /* Jedna kompaktní společná bublina. Počet sloupců určuje výhradně
           šířka panelu, nikoli délka aktuální hodnoty nebo její absence. */
        .replay-values { min-width:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr)); gap:6px 8px; padding:6px; box-sizing:border-box; background:#fff0d6; color:#151515; border:1px solid #e09b32; border-radius:4px; font-size:11px; line-height:1.35; }
        .replay-values:empty { display:none; }
        .replay-value { min-width:0; }
        .replay-value-label { font-size:.95em; overflow-wrap:anywhere; }
        .replay-value-number { display:block; min-height:1.5em; line-height:1.5; font-weight:500; font-variant-numeric:tabular-nums; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        button, select, input { font: inherit; color: var(--primary-text-color); background: var(--card-background-color);
          border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px; }
        button { cursor: pointer; }
        .rides { display: grid; gap: 6px; }
        .rides button { text-align: left; }
        .rides button.edited-ride { background: color-mix(in srgb, #69aef2 17%, var(--card-background-color, white)); }
        .rides button.remainder-ride { background: color-mix(in srgb, #f8a552 21%, var(--card-background-color, white)); }
        .parameter-group { min-width:0; margin:4px 0; border-bottom:1px solid var(--divider-color,#ddd); padding:3px 0; }
        .profile-content { padding-inline-start: 14px; min-width:0; box-sizing:border-box; }
        .profile-content input,.profile-content select { max-width:100%; min-width:0; box-sizing:border-box; }
        .note-row { border-bottom:1px solid var(--divider-color,#ddd); padding:8px 0; overflow-wrap:anywhere; }
        .note-fields { display:grid; gap:6px; min-width:0; }
        .note-fields input { width:100%; min-width:0; box-sizing:border-box; }
        .parameter-group summary { font-weight:600; cursor:pointer; padding:4px 0; }
        fieldset { min-width:0; max-width:100%; box-sizing:border-box; }
        .parameter-group label { max-width:100%; overflow-wrap:anywhere; }
        fieldset label { display: inline-flex; align-items: center; margin: 4px 10px 4px 0; }
        canvas { width: 100%; height: 150px; display: block; }
      </style><ha-card><div class="brand"><strong>WonderShift View</strong></div><div class="body"></div></ha-card>`;
    this.body = this.shadowRoot.querySelector(".body");
    this.filter = {period: localStorage.getItem("wondershift-view-period") || "all",
      date: this.dateKey(new Date())};
  }

  async renderMap(host, tracks, markers = [], routePoints = [], overview = [], showValues = false, appearance = null) {
    const points = tracks.flatMap(track => track.points).concat(markers.map(marker => marker.geometry.coordinates));
    if (!points.length) {
      host.textContent = this.t("Žádná trasa k zobrazení.","No route to display.");
      return;
    }
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [lon, lat] of points) {
      bounds[0] = Math.min(bounds[0], lon);
      bounds[1] = Math.min(bounds[1], lat);
      bounds[2] = Math.max(bounds[2], lon);
      bounds[3] = Math.max(bounds[3], lat);
    }
    const x = (bounds[0] + bounds[2]) / 2;
    const y = (bounds[1] + bounds[3]) / 2;
    const span = Math.max((bounds[2] - bounds[0]) / 360,
      (bounds[3] - bounds[1]) / (360 * Math.max(0.05, Math.cos(y * Math.PI / 180))), 1e-7);
    const zoom = Math.max(0, Math.min(17, Math.floor(Math.log2(
      Math.max(80, Math.min(host.clientWidth || 320, 240) - 56) / (256 * span)))));
    const revision = Symbol();
    host.mapRevision = revision;
    try {
      const helpers = await window.loadCardHelpers?.();
      if (host.mapRevision !== revision || !host.isConnected) return;
      if (!helpers || !customElements.get("map-card")) {
        host.textContent = this.t("Pro zobrazení trasy nainstaluj v HACS Map Card a obnov dashboard.","Install Map Card in HACS and refresh the dashboard to display the route.");
        return;
      }
      const id = this.config.selected || "sensor.wondershift_view_vybrana_jizda";
      const state = this._hass.states[id] || {entity_id: id, state: "active"};
      const icons = {
        start: "mdi:play-circle",
        online: "mdi:motorbike",
        finish: "mdi:flag-checkered",
        min_elevation: "mdi:image-filter-hdr",
        max_elevation: "mdi:image-filter-hdr",
        min_speed_gps: "mdi:speedometer-slow",
        max_speed_gps: "mdi:speedometer",
        min_speed_can: "mdi:speedometer-slow",
        max_speed_can: "mdi:speedometer",
      };
      for(const marker of markers) {
        const k=marker.properties.kind;
        if(k.startsWith("min_param:")||k.startsWith("max_param:"))icons[k]=k.includes("LEAN")?"mdi:angle-acute":"mdi:chart-line";
        if(k==="max_lean")icons[k]="mdi:angle-acute";
      }
      const extrema = markers.filter(marker => !Object.hasOwn(icons, marker.properties.kind) && !customMarkerKind(marker.properties.kind));
      const pointLabels = [], extremeMarkers = [];
      const localState = {
        ...state,
        attributes: {...state.attributes, latitude: y, longitude: x,
          map_geojson: {type: "FeatureCollection", features: extrema}},
      };
      const mapStates = {...this._hass.states, [id]: localState};
      const geojsonEntity = (entity, color) => ({
        // Pomocné GeoJSON vrstvy nejsou skutečné entity HA.
        entity, tap_action: {action: "none"}, geojson: {attribute: "map_geojson", hide_marker: true, color},
      });
      const entities = [];
      const byColor = new Map();
      for (const {points, color} of tracks) {
        if (points.length < 2) continue;
        if (!byColor.has(color)) byColor.set(color, []);
        byColor.get(color).push(points);
      }
      for (const [color, lines] of byColor) {
        const entity = `sensor.wondershift_view_map_layer_${entities.length}`;
        mapStates[entity] = {...localState, entity_id: entity, attributes: {
          ...localState.attributes,
          map_geojson: {type: "MultiLineString", coordinates: lines},
        }};
        entities.push(geojsonEntity(entity, color));
      }
      if (extrema.length) entities.push(geojsonEntity(id, "#2563eb"));
      for (const marker of markers) {
        const kind = marker.properties.kind;
        if(customMarkerKind(kind)){
          const [longitude,latitude]=marker.geometry.coordinates,p=marker.properties;
          extremeMarkers.push({lon:longitude,lat:latitude,style:extremeStyle(kind),value:showValues?markerValue(p):null,
            label:[p.Název,p.Poznámka,p.Hodnota||(p.Úhel_deg!=null?p.Úhel_deg+"°":p.Rychlost_kmh!=null?p.Rychlost_kmh+" km/h":null),p.Čas?new Date(p.Čas).toLocaleString():null].filter(Boolean).join(" · ")});
          continue;
        }
        if (!Object.hasOwn(icons, kind)) continue;
        const entity = `sensor.wondershift_view_map_marker_${entities.length}`;
        const [longitude, latitude] = marker.geometry.coordinates;
        mapStates[entity] = {...state, entity_id: entity, attributes: {
          latitude, longitude, friendly_name: marker.properties.Název,
        }};
        const minimum = kind.startsWith("min_");
        const maximum = kind.startsWith("max_");
        if (minimum || maximum) pointLabels.push([longitude, latitude,
          [marker.properties.Název, marker.properties.Hodnota || (marker.properties.Úhel_deg!=null?marker.properties.Úhel_deg+"°":null), marker.properties.Čas ? new Date(marker.properties.Čas).toLocaleString():null].filter(Boolean)]);
        entities.push({entity, display: "icon", size: 30, icon: icons[kind],
          label: minimum ? "↓" : maximum ? "↑" : undefined,
          color: minimum ? "#2563eb" : maximum ? "#b45309" : kind === "start" ? "#15803d" : "#b91c1c",
          tap_action: {action: "none"}});
      }
      const mapConfig = this.config.map_card || {};
      const {base_maps: extraMaps, custom_basemap: customBase, ...options} = mapConfig;
      const osm = {name: "OpenStreetMap", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        attribution: '© OpenStreetMap contributors · <a href="https://www.openstreetmap.org/copyright">https://www.openstreetmap.org/copyright</a>',
        maxNativeZoom: 19};
      const basemaps = [osm];
      const customMap = options.tile_layer_url || options.tile_layers?.length
        ? {name: "Vlastní podklad"} : null;
      if (customMap) basemaps.push(customMap);
      const configured = mapSources(mapConfig,this.settings);
      for (const layer of configured) {
        // Google 2D vrstvu spravuje Leaflet plugin, nikoli obecný XYZ/export.
        if(layer.type==="google2d"){if(layer.api_key&&!basemaps.some(b=>b.name===layer.name))basemaps.push({...layer,infourl:googleInfo,use_to_export:false});continue;}
        if (!layer?.name || typeof layer.url !== "string" || !layer.attribution
          || basemaps.some(base => base.name === layer.name)) continue;
        if (layer.type === "wms") {
          if (layer.layers) basemaps.push(layer);
        } else if (!layer.type || ["wmts", "xyz"].includes(layer.type)) {
          const url = layer.url.replaceAll("{TileMatrix}", "{z}")
            .replaceAll("{TileCol}", "{x}").replaceAll("{TileRow}", "{y}");
          if (["{z}", "{x}", "{y}"].every(token => url.includes(token))) {
            basemaps.push({...layer, url});
          }
        }
      }
      const mapHost = document.createElement("div");
      const showMap = (base) => {
        host.exportMap = null;
        const google2d=base?.type==="google2d";
        const exportAllowed = google2d?false:base ? base === osm || base.use_to_export === true : options.use_to_export === true;
        host.exportBase = exportAllowed && base !== osm ? base || (options.tile_layer_url ? {
          ...options.tile_layer_options, url: options.tile_layer_url, attribution: options.tile_layer_attribution,
        } : null) : null;
        host.exportLiveTiles = exportAllowed && (base?.type === "wms" || !options.wms?.length)
          && (Boolean(base) || !options.tile_layers?.length);
        const card = helpers.createCardElement({
          ...options, type: "custom:map-card", focus_entity: id, zoom, entities,
          plugins: [...(options.plugins || []), {
            name: "WonderShift body trasy",
            url: new URL("./route-point-tooltip.js?v=0.2.12", import.meta.url).href,
            options: {google2d:google2d?{api_key:base.api_key,google_mode:base.google_mode,language:this._hass?.language||"cs",error:this.t("Google 2D nedostupné – ověř API klíč a účet.","Google 2D unavailable – check API key and account.")}:null,moreLabel:this.t("dalších","more"),points: routePoints, labels: pointLabels, extremeMarkers, overview, anchors:markers.filter(m=>["start","finish"].includes(m.properties.kind)).map(m=>m.geometry.coordinates)},
          }],
          ...(base?.type === "wms" || google2d ? {vector_style: false} : {}),
          tile_layer_url: google2d?blankTile:base?.type === "wms" ? "" : base?.url ?? options.tile_layer_url,
          wms: google2d?[]:base?.type === "wms" ? [{
            name: base.name, url: base.url, visible: true,
            options: {layers: base.layers, version: "1.1.1", format: "image/png", attribution: base.attribution},
          }] : options.wms,
          tile_layer_attribution: google2d?"":base?.attribution ?? options.tile_layer_attribution,
          tile_layers: base ? [] : options.tile_layers,
          tile_layer_options: {referrerPolicy: "strict-origin", ...options.tile_layer_options,
            ...(base?.maxNativeZoom ? {maxNativeZoom: base.maxNativeZoom} : {})},
        });
        card.hass = {...this._hass, states: mapStates};
        mapHost.replaceChildren(card);
      };
      const controls = document.createElement("div");
      // Společná pružná šířka pro Knihu jízd i Analýzu; barvy pouze v detailu.
      controls.className="analysis-map-controls";
      const header=this.element(controls,"div");header.className="analysis-map-header";
      this.element(header,"span",this.t("Mapový podklad","Basemap"));
      if(appearance){
        const colors=this.element(header,"div");colors.className="route-colors";
        colors.setAttribute("role","radiogroup");colors.setAttribute("aria-label",this.t("Barva trasy","Route color"));
        this.element(colors,"span",this.t("Trasa","Route"));
        for(const [color,cs,en] of routeColors){
          const label=this.element(colors,"label");label.title=this.t(cs,en);
          const radio=this.element(label,"input");radio.type="radio";radio.name="analysis-route-color";
          radio.value=color;radio.checked=appearance.color===color;radio.setAttribute("aria-label",label.title);
          const swatch=this.element(label,"span");swatch.className="route-swatch";swatch.style.backgroundColor=color;
          // Pouze opětovné vykreslení mapy stávající cestou; replay čas zůstává.
          radio.onchange=()=>{if(radio.checked)appearance.change(color);};
        }
      }
      const row=this.element(controls,"div");row.className="map-controls";
      const select=this.element(row,"select");select.setAttribute("aria-label",this.t("Mapový podklad","Basemap"));
      const account = this.element(row, "a", "Info");
      account.target = "_blank";
      account.rel = "noopener noreferrer";
      const storageKey = "wondershift-view-basemap";
      const preferred = localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey)
        || customMap?.name || osm.name;
      for (const {name} of basemaps) select.add(new Option(name, name));
      select.value = basemaps.some(base => base.name === preferred) ? preferred : osm.name;
      const change = () => {
        const base = basemaps.find(item => item.name === select.value);
        account.removeAttribute("href");
        try {
          const link = new URL(base?.infourl || (base === customMap ? options.infourl : ""));
          if (["https:", "http:"].includes(link.protocol)) account.href = link.href;
        } catch {
          // Odkaz je volitelný.
        }
        account.hidden = !account.hasAttribute("href");
        showMap(base === customMap ? null : base);
      };
      select.addEventListener("change", () => {
        localStorage.setItem(storageKey, select.value);
        change();
      });
      host.replaceChildren(controls, mapHost);
      change();
    } catch (error) {
      console.warn("WonderShift View: Map Card", error);
      host.textContent = this.t("Map Card se nepodařilo načíst.","Could not load Map Card.");
    }
  }

  set hass(hass) {
    this._hass = hass;
    const catalog = this.config.catalog || "sensor.wondershift_view_kniha_jizd";
    const selected = this.config.selected || "sensor.wondershift_view_vybrana_jizda";
    const state = hass.states[this.config.mode === "detail" ? selected : catalog];
    if(this.config.mode==="online"){
      const points=(this.config.tracker_ids||[]).map(id=>hass.states[id]).filter(s=>s&&Number.isFinite(s.attributes?.longitude)&&Number.isFinite(s.attributes?.latitude)).map(s=>({type:"Feature",geometry:{type:"Point",coordinates:[s.attributes.longitude,s.attributes.latitude]},properties:{kind:"online",Název:s.attributes.friendly_name||s.entity_id}}));
      const key=JSON.stringify(points);
      if(!this.settingsRequested){this.settingsRequested=true;settingsRequest(hass).then(data=>{this.settings=data;this.onlineKey=null;if(this.isConnected)this.hass=this._hass;}).catch(()=>{this.settingsRequested=false;});}
      if(key===this.onlineKey)return;this.onlineKey=key;
      this.body.replaceChildren();const host=this.element(this.body,"div");this.renderMap(host,[],points);return;
    }
    if(!this.settingsRequested){this.settingsRequested=true;settingsRequest(hass).then(data=>{
      this.settings=data;
      if(this.isConnected){
        if(this.config.mode==="detail"&&this.replayBusy()){this.pendingSettingsRefresh=true;this.pendingReplayRefresh=true;}
        else this.render();
      }
    }).catch(()=>{this.settingsRequested=false;});}
    const profiles=profileData(hass);
    const sameRide=this.config.mode==="detail"&&this.seen&&this.state?.attributes?.summary&&
      (!state?.attributes?.summary || this.state.state===state.state);
    // Keep the displayed ride snapshot stable during playback, including
    // transient unavailability. A different valid ride is never deferred.
    // Po hlášení samovolného zavření replay (28.12.2026) odkládáme refresh stejné jízdy.
    // Účinek na skutečném HA Android zatím čeká na praktické ověření.
    if(sameRide&&this.replayBusy()){
      if(this.state!==state||this.profileState!==profiles)this.pendingReplayRefresh=true;
      return;
    }
    const forced=this.pendingSettingsRefresh;
    this.pendingSettingsRefresh=false;this.pendingReplayRefresh=false;
    const sameData=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
    const unchanged=this.seen&&(
      (this.state===state&&this.profileState===profiles)||
      (sameRide&&state?.attributes?.summary&&sameData(this.state.attributes,state.attributes)&&sameData(this.profileState,profiles))
    );
    this.profileState=profiles;
    this.state=state;
    this.seen=true;
    if(!unchanged||forced)this.render();
  }

  replayBusy(){return Boolean(this.replay3dSession||this.replay2dPlaying);}
  flushReplayRefresh(){
    // An event may still be updating the slider or closing the overlay.
    queueMicrotask(()=>{
      if(this.isConnected&&this.pendingReplayRefresh&&!this.replayBusy()&&this._hass)this.hass=this._hass;
    });
  }
  disposeReplays(){
    // Pozorovatel grafů patří pouze k aktuálnímu detailu, ne k další jízdě.
    this.graphResize?.disconnect();this.graphResize=null;
    this.replayStop?.();this.replayStop=null;this.replayRefresh=null;this.replay2dPlaying=false;
    const session=this.replay3dSession;this.replay3dSession=null;
    session?.close?.();
  }
  async openRideReplay(button,options){
    if(this.replay3dSession)return;
    const session={close:null};this.replay3dSession=session;button.disabled=true;
    const close=()=>{
      if(this.replay3dSession!==session)return;
      this.replay3dSession=null;session.close?.();button.disabled=false;this.flushReplayRefresh();
    };
    try{
      const mod=await import("./replay3d.js?v=0.2.12");
      if(this.replay3dSession!==session||!button.isConnected){close();return;}
      const dispose=await mod.openReplay(this.body,{...options,settings:this.settings,config:this.config,hass:this._hass,t:(a,b)=>this.t(a,b),close});
      if(this.replay3dSession!==session||!button.isConnected){dispose?.();close();return;}
      session.close=dispose;
    }catch(e){
      if(this.replay3dSession===session){close();if(button.isConnected)this.element(this.body,"div",String(e.message||e));}
    }
  }

  dateKey(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  element(parent, tag, content) {
    const node = document.createElement(tag);
    if (content != null) node.textContent = this.t(content, Object.hasOwn(UI_EN,content)?UI_EN[content]:content);
    parent.append(node);
    return node;
  }

  viewPath(key, fallback) {
    if (this.config[key]) return this.config[key];
    const parts = location.pathname.split("/").filter(Boolean);
    return `/${parts[0] || "wondershift-view"}/${fallback}`;
  }

  navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));
  }

  /** Identita patří záznamu, nikdy aktuálně připojenému zařízení. */
  rideIdentity(ride) {
    const translate = (this._hass?.language || "").startsWith("cs");
    const vins = Array.isArray(ride.vehicle_vins) ? ride.vehicle_vins : [];
    const names = new Set(Array.isArray(ride.vehicle_names) ? ride.vehicle_names : []);
    for (const vin of vins) {
      const label = this.config.vehicles?.[vin];
      if (typeof label === "string" && label.trim()) names.add(label.trim());
    }
    const assigned=resolveProfile(ride,profileData(this._hass));
    if(assigned) names.add(assigned.name);
    const parts = [...names, ...vins.map(v => "VIN " + v)];
    if (ride.vin_sources?.includes("SIMULATOR")) parts.push(ride.vin_sources.includes("CAN") ? (translate ? "CAN + simulace" : "CAN + simulation") : "SIM");
    return parts.join(" · ");
  }

  display(value, unit) {
    return value == null ? "—" : `${new Intl.NumberFormat("cs", {maximumFractionDigits: 1}).format(value)} ${unit}`;
  }

  duration(value) {
    return value == null ? "—" : `${Math.floor(value / 3600)} h ${Math.floor(value / 60) % 60} min`;
  }

  render() {
    this.disposeReplays();
    this.body.replaceChildren();
    if (this.config.mode === "detail") this.detail();
    else this.catalog();
  }

  printDetailSelect(controls) {
    const label = this.element(controls, "label", "Detail podkladu A4 ");
    const select = this.element(label, "select");
    for (const [value, name] of [[0, "Běžný"], [1, "+1"], [2, "+2"]]) {
      this.element(select, "option", name).value = String(value);
    }
    return select;
  }

  catalog() {
    const filters = this.element(this.body, "div");
    filters.className = "filters";
    const select = this.element(filters, "select");
    select.setAttribute("aria-label", "Období");
    for (const [value, label] of Object.entries({all: "Celkem", year: "Rok", month: "Měsíc", week: "Týden", day: "Den", undated: "Bez časových značek"})) {
      this.element(select, "option", label).value = value;
    }
    select.value = this.filter.period;
    const date = this.element(filters, "input");
    date.type = "date";
    date.value = this.filter.date;
    date.disabled = ["all", "undated"].includes(select.value);
    date.setAttribute("aria-label", "Datum v období");
    const update = () => {
      this.filter = {period: select.value, date: date.value || this.dateKey(new Date())};
      localStorage.setItem("wondershift-view-period", this.filter.period);
      this.render();
    };
    select.onchange = date.onchange = update;
    const status = this.element(this.body, "div", this.state?.attributes.archive_status || "");
    status.setAttribute("role", "status");
    if (!status.textContent) status.hidden = true;
    const refresh = this.element(filters, "button", "Obnovit archiv");
    refresh.onclick = async () => {
      refresh.disabled = true;
      try {
        await this._hass.callService("button", "press", {}, {entity_id: this.config.refresh || "button.wondershift_view_obnovit_archiv"});
      } catch {
        status.hidden = false;
        status.textContent = this.t("Archiv se nepodařilo obnovit.","Could not refresh the archive.");
      } finally { refresh.disabled = false; }
    };
    if (this._hass.user?.is_admin) {
      const area=this.element(this.body,"div");
      const button=this.element(area,"button",this.t("Zobrazit neukončené jízdy","Show unfinished rides"));
      const details=this.element(area,"div");
      details.hidden=true;
      const load=async(action="list",ride="")=>{
        button.disabled=true;
        try {
          const rows=await this._hass.callWS({type:"wondershift_view/live_recovery",action,ride});
          details.replaceChildren();
          this.liveCount=rows.length;
          button.textContent=this.t("Skrýt neukončené jízdy","Hide unfinished rides")+" ("+rows.length+")";
          if(!rows.length)this.element(details,"span","Žádné neukončené jízdy.");
          for(const row of rows){
            const entry=this.element(details,"div",row.id+" · "+row.parts+" částí · "+(row.bytes/1048576).toFixed(2)+" MB");
            const op=this.element(entry,"button",row.recovered?"Odstranit použité Live části":"Obnovit jízdu");
            op.onclick=()=>{
              const msg=row.recovered?"Odstranit ověřené Live části této obnovené jízdy?":"Obnovit pouze již zazálohované úseky? Potvrď, že jízda neprobíhá.";
              if(window.confirm(msg))load(row.recovered?"cleanup":"recover",row.id);
            };
          }
        } catch(e){details.textContent=e.message||this.t("Live zálohu nelze načíst.","Could not load the live backup.");}
        finally{button.disabled=false;}
      };
      button.onclick=()=>{
        details.hidden=!details.hidden;
        if(!details.hidden) {this.liveOpen=true;button.textContent=this.t("Skrýt neukončené jízdy","Hide unfinished rides");load();}
        else {this.liveOpen=false;button.textContent=this.t("Zobrazit neukončené jízdy","Show unfinished rides")+(Number.isInteger(this.liveCount)?" ("+this.liveCount+")":"");}
      };
    }
    const archive = this.state?.attributes.rides || [];
    const pdata=profileData(this._hass);
    if(this._hass.user?.is_admin){this.profileEditor(archive,pdata);settingsPanel(this.body,this._hass,this.config,data=>{this.settings=data;this.render();},(a,b)=>this.t(a,b));}
    const linkLabel=this.element(filters,"label");const showLinked=this.element(linkLabel,"input");showLinked.type="checkbox";showLinked.checked=localStorage.getItem("ws-show-linked")==="true";linkLabel.append(this.t("Doplňkové záznamy","Linked records"));showLinked.onchange=()=>{localStorage.setItem("ws-show-linked",String(showLinked.checked));this.render();};
    const moto=this.element(filters,"select");
    this.element(moto,"option",this.t("Všechny profily","All profiles")).value="";
    this.element(moto,"option",this.t("Nepřiřazené","Unassigned")).value="unassigned";
    for(const p of pdata.profiles) this.element(moto,"option",p.name).value=p.id;
    moto.value=localStorage.getItem("wondershift-view-profile")||"";
    if(moto.selectedIndex<0)moto.value="";
    moto.onchange=()=>{localStorage.setItem("wondershift-view-profile",moto.value);this.render();};
    const source=this.element(filters,"select");
    this.element(source,"option",this.t("Všechny identifikátory","All identifiers")).value="";
    for(const id of [...new Set(archive.flatMap(r=>r.source_identifiers||[]))].sort()) this.element(source,"option",id).value=id;
    source.value=localStorage.getItem("wondershift-view-source")||"";
    if(source.selectedIndex<0)source.value="";
    source.onchange=()=>{localStorage.setItem("wondershift-view-source",source.value);this.render();};
    const categories = [...new Set(archive.flatMap(ride => ride.categories || [""]))];
    const categoryKey = "wondershift-view-category";
    let selectedCategory = "";
    if (categories.some(Boolean)) {
      const category = this.element(filters, "select");
      category.setAttribute("aria-label", "Kategorie tras");
      this.element(category, "option", "Všechny kategorie").value = "";
      categories.sort((a, b) => a.localeCompare(b, "cs"));
      for (const name of categories) {
        this.element(category, "option", categoryLabel(name,(a,b)=>this.t(a,b))).value = `folder:${name}`;
      }
      const preferred = localStorage.getItem(categoryKey) || "";
      const equivalent=[...category.options].find(option=>option.value.toLocaleLowerCase()===preferred.toLocaleLowerCase())?.value;
      category.value = equivalent||"";
      selectedCategory = category.value;
      category.onchange = () => {
        localStorage.setItem(categoryKey, category.value);
        this.render();
      };
    }
    // VIN je vlastnost jízdy, ne adresář. Stejný filtr platí pro součty, graf i mapu.
    const vinKey = "wondershift-view-vin";
    const vins = [...new Set(archive.flatMap(ride => ride.vehicle_vins || []))].sort();
    const vin = this.element(filters, "select");
    vin.setAttribute("aria-label", "Motocykl podle VIN");
    this.element(vin, "option", "Všechny motocykly").value = "";
    this.element(vin, "option", "Bez VIN").value = "missing";
    for (const id of vins) {
      const label = this.config.vehicles?.[id];
      this.element(vin, "option", (label ? label + " · " : "") + id).value = id;
    }
    const savedVin = localStorage.getItem(vinKey) || "";
    vin.value = [...vin.options].some(option => option.value === savedVin) ? savedVin : "";
    const selectedVin = vin.value;
    vin.onchange = () => {localStorage.setItem(vinKey, vin.value); this.render();};
    const criteria = this.rideCriteria ||= {};
    const fields = [
      ["date", "Datum", "date", ride => ride.start_at && this.dateKey(new Date(ride.start_at))],
      ["distance", "Délka (km)", "number", ride => ride.distance_km],
      ["duration", "Doba (min)", "number", ride => ride.duration_s == null ? null : ride.duration_s / 60],
      ["speed", this.t("Max. rychlost (km/h)","Max speed (km/h)"), "number", ride => {
        const mode=localStorage.getItem("wondershift-speed")||"auto";
        return mode==="can"?ride.max_speed_can_kmh:mode==="gps"?ride.max_speed_gps_kmh:mode==="both"?
          (ride.max_speed_can_kmh==null&&ride.max_speed_gps_kmh==null?null:Math.max(ride.max_speed_can_kmh??-Infinity,ride.max_speed_gps_kmh??-Infinity)):
          ride.max_speed_auto_kmh??ride.max_speed_can_kmh??ride.max_speed_gps_kmh;
      }],
    ];
    const rides = archive.filter(ride =>
      (showLinked.checked||!ride.linked_to) &&
      (!moto.value || (moto.value==="unassigned" ? !resolveProfile(ride,pdata) : resolveProfile(ride,pdata)?.id===moto.value)) &&
      (!source.value || (ride.source_identifiers||[]).includes(source.value)) &&
      (!selectedVin || (selectedVin === "missing" ? !(ride.vehicle_vins || []).length : (ride.vehicle_vins || []).includes(selectedVin))) &&
      (!selectedCategory ||
        (ride.categories || [""]).some(name => `folder:${name}` === selectedCategory)) &&
      this.matches(ride) && fields.every(([key, , type, read]) => {
        const from = criteria[key + "From"];
        const to = criteria[key + "To"];
        if (!from && !to) return true;
        const value = read(ride);
        const parse = type === "number" ? Number : String;
        return value != null && (!from || value >= parse(from)) && (!to || value <= parse(to));
      }));
    const uniqueRides=rides.filter(r=>!r.linked_to);
    this.periodChart(uniqueRides);
    const sum = key => uniqueRides.some(ride => ride[key] != null)
      ? uniqueRides.reduce((total, ride) => total + (ride[key] ?? 0), 0) : null;
    this.element(this.body, "strong", `${uniqueRides.length} ${this.t("jízd","rides")} · ${this.display(sum("distance_km"), "km")} · ${this.duration(sum("duration_s"))}`);
    const map = this.element(this.body, "div");map.className="analysis-map";
    const printControls = this.element(this.body, "div");
    printControls.className = "filters";
    const printDetail = this.printDetailSelect(printControls);
    const printButton = this.element(printControls, "button", "Mapa A4 · PDF");
    printButton.disabled = true;
    const printStatus = this.element(printControls, "span");
    printStatus.setAttribute("role", "status");
    let printable = null;
    let printing = false;
    printButton.onclick = async () => {
      if (!printable || printing) return;
      const {tracks, count, distance} = printable;
      printing = printButton.disabled = true;
      printStatus.textContent = this.t("Připravuji mapu…","Preparing map…");
      try {
        const pdf = await exportRoutePdf(map.exportBase, tracks, [],
          [`${count} ${this.t("zobrazených jízd","displayed rides")}`, this.display(distance, "km")], Number(printDetail.value), true, this.t("cs-CZ","en-US"));
        downloadOptions(printStatus,pdf,nextExportName(Date.now(),"BOOK_A4","pdf"),this._hass,(a,b)=>this.t(a,b));
      } catch (error) {
        console.warn("WonderShift View: export přehledu", error);
        printStatus.textContent = this.t("Mapu se nepodařilo vytvořit.","Could not create the map.");
      } finally {
        printing = false;
        printButton.disabled = !printable;
      }
    };
    const selected = ride => this.mapRideIds == null || this.mapRideIds.has(ride.id);
    const drawOverviewMap = () => {
      const shown = rides.filter(selected);
      const ids = shown.map(ride => ride.id);
      const request = Symbol();
      map.overviewRequest = request;
      map.mapRevision = null;
      printable = null;
      printButton.disabled = true;
      const current = () => map.isConnected && map.overviewRequest === request;
      if (!ids.length) {
        map.mapRevision = null;
        map.textContent = this.t("Na mapě nejsou vybrané žádné jízdy.","No rides selected on the map.");
        return;
      }
      this._hass.callWS({type: "wondershift_view/routes", ride_ids: ids})
        .then(async routes => {
          if (!current()) return;
          const mapped = shown.filter(ride => routes[ride.id]?.some(line => line.length >= 2));
          const overview = mapped.map(ride => ({
            lines: routes[ride.id].filter(line => line.length >= 2),
            label: [ride.name, ride.start_at ? new Date(ride.start_at).toLocaleString("cs-CZ")
              : ride.name ? null : ride.id, this.display(ride.distance_km, "km")].filter(Boolean).join(" · "),
            color: rideColor(ride.id),
          }));
          const tracks = overview.flatMap(({lines, color}) => lines.map(points => ({points, color})));
          await this.renderMap(map, tracks, [], [], overview);
          if (!current() || !tracks.length) return;
          const distances = mapped.map(ride => ride.distance_km).filter(Number.isFinite);
          printable = {tracks, count: mapped.length,
            distance: distances.length ? distances.reduce((a, b) => a + b, 0) : null};
          printButton.disabled = printing;
        })
        .catch(() => { if (current()) map.textContent = this.t("Trasy se nepodařilo načíst.","Could not load routes."); });
    };
    if (rides.length) map.textContent = this.t("Načítám trasy…","Loading routes…");
    drawOverviewMap();
    const advanced = this.element(this.body, "details");
    advanced.open = Boolean(this.rideFiltersOpen);
    advanced.ontoggle = () => { this.rideFiltersOpen = advanced.open; };
    this.element(advanced, "summary", "Filtry jízd");
    for (const [key, label, type] of fields) {
      const group = this.element(advanced, "fieldset");
      this.element(group, "legend", label);
      for (const [suffix, caption] of [["From", "Od"], ["To", "Do"]]) {
        const control = this.element(this.element(group, "label", caption + " "), "input");
        control.type = type;
        if (type === "number") {
          control.min = "0";
          control.step = "any";
        }
        control.value = criteria[key + suffix] || "";
        control.onchange = () => {
          if (!control.checkValidity()) return;
          criteria[key + suffix] = control.value;
          this.render();
        };
      }
    }
    this.element(advanced, "button", "Vymazat filtry").onclick = () => {
      this.rideCriteria = {};
      this.render();
    };
    const mapSelection = this.element(this.body, "div");
    mapSelection.className = "filters";
    for (const [label, selection] of [
      ["Na mapu vše z filtru", () => null],
      ["Na mapu nic", () => new Set()],
    ]) {
      this.element(mapSelection, "button", label).onclick = () => {
        this.mapRideIds = selection();
        this.render();
      };
    }
    if (this._hass.user?.is_admin) this.rideEditor(rides.filter(ride => !ride.edit_id));
    const list = this.element(this.body, "div");
    list.className = "rides";
    if (!rides.length) this.element(list, "span", "Žádné jízdy neodpovídají filtru.");
    for (const ride of rides) {
      const label = ride.start_at ? new Date(ride.start_at).toLocaleString("cs-CZ") : ride.id;
      const row = this.element(list, "div");
      row.style.cssText = "display:grid;grid-template-columns:auto minmax(0, 1fr);gap:6px;align-items:center";
      const check = this.element(row, "input");
      check.type = "checkbox";
      check.checked = selected(ride);
      check.setAttribute("aria-label", `Zobrazit na mapě: ${label}`);
      check.onchange = () => {
        this.mapRideIds ??= new Set(rides.map(item => item.id));
        if (check.checked) this.mapRideIds.add(ride.id);
        else this.mapRideIds.delete(ride.id);
        drawOverviewMap();
      };
      const button = this.element(row, "button", `${ride.recovered ? this.t("Rekonstruovaná · ","Recovered · ") : ""}${ride.name ? ride.name + this.t(" · Upravená · "," · Edited · ") : ""}${label}${ride.activity_types?.length ? " · "+ride.activity_types.map(name=>categoryLabel(name,(a,b)=>this.t(a,b))).join(" / ") : ""} · ${this.display(ride.distance_km, "km")} · ${this.duration(ride.duration_s)}${this.rideIdentity(ride) ? " · " + this.rideIdentity(ride) : ""}`);
      const dot = document.createElement("span");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = `display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;background:${rideColor(ride.id)}`;
      button.prepend(dot);
      if (ride.edit_id) button.classList.add(ride.is_remainder ? "remainder-ride" : "edited-ride");
      button.onclick = async () => {
        list.inert = true;
        status.hidden = false;
        status.textContent = this.t("Načítám jízdu z archivu…","Loading ride from archive…");
        try {
          await this._hass.callService("wondershift_view", "select_ride", {ride_id: ride.id});
          status.textContent = "";
          status.hidden = true;
          this.navigate(this.viewPath("detail_path", "analyza"));
        } catch {
          status.textContent = this.t("Jízdu se nepodařilo načíst.","Could not load the ride.");
        } finally { list.inert = false; }
      };
    }
  }


  profileEditor(rides,pdata) {
    const box=this.element(this.body,"details");
    box.open=Boolean(this.profilesOpen);box.ontoggle=()=>{this.profilesOpen=box.open;};
    this.element(box,"summary",this.t("Motocykly · nastavení","Motorcycles · settings"));
    const data=structuredClone(pdata);
    // Vnořený obsah pouze vizuálně odlišit od sousedních nastavení.
    const content=this.element(box,"div");content.className="profile-content";
    const status=this.element(content,"div");
    const save=async()=>{
      try{await this._hass.callWS({type:"wondershift_view/vehicle_profiles",data});status.textContent=this.t("Uloženo","Saved");}
      catch(e){status.textContent=e.message||this.t("Nelze uložit","Save failed");}
    };
    const sel=this.element(content,"select");this.element(sel,"option",this.t("Nový motocykl","New motorcycle")).value="";
    for(const p of data.profiles)this.element(sel,"option",p.name).value=p.id;
    const form=this.element(content,"div");
    const input=(parent,label,type="text",value="")=>{
      const l=this.element(parent,"label",label+" ");const i=this.element(l,"input");i.type=type;i.value=value;return i;
    };
    const show=()=>{
      form.replaceChildren();
      const p=data.profiles.find(p=>p.id===sel.value);
      const n=input(form,this.t("Název","Name"),"text",p?.name||"");
      const v=input(form,"VIN","text",p?.vin||"");
      const vins=this.element(form,"select");this.element(vins,"option",this.t("VIN ze záznamu","VIN from rides")).value="";
      for(const vin of [...new Set(rides.flatMap(r=>r.vehicle_vins||[]))].sort())this.element(vins,"option",vin).value=vin;
      vins.onchange=()=>{if(vins.value)v.value=vins.value;};
      this.element(form,"button",this.t("Uložit profil","Save profile")).onclick=()=>{
        if(!n.value.trim())return;
        if(p){p.name=n.value.trim();p.vin=v.value.trim();}
        else {
          const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
          data.profiles.push({id,name:n.value.trim(),vin:v.value.trim(),assignments:[]});
          this.profileEditId=id;
        }
        save();
      };
      if(!p)return;
      const history=this.element(form,"details");this.element(history,"summary",this.t("Historie přiřazení Bridge","Bridge assignment history"));
      const local=iso=>{const d=new Date(iso);return Number.isFinite(+d)?new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16):"";};
      for(const a of p.assignments){
        const row=this.element(history,"div",a.mac+" ");
        const from=input(row,this.t("Od","From"),"datetime-local",local(a.from));
        const to=input(row,this.t("Do","To"),"datetime-local",local(a.to));
        this.element(row,"button",this.t("Uložit dobu","Save interval")).onclick=()=>{
          if(!from.value)return;a.from=new Date(from.value).toISOString();a.to=to.value?new Date(to.value).toISOString():"";save();
        };
        this.element(row,"button",this.t("Odstranit","Remove")).onclick=()=>{if(confirm(this.t("Odstranit přiřazení?","Remove assignment?"))){p.assignments=p.assignments.filter(x=>x!==a);save();}};
      }
      const mac=input(history,this.t("Identifikátor Bridge (MAC)","Bridge identifier (MAC)"));
      const known=this.element(history,"select");this.element(known,"option",this.t("Vybrat zařízení","Select device")).value="";
      const ids=new Set(rides.flatMap(r=>r.source_identifiers||[]));
      for(const d of Object.values(this._hass.devices||{})){
        for(const x of d.identifiers||[]){
          const m=/^wondershift-([0-9a-f]{12})$/i.exec(x[1]||"");if(m)ids.add(m[1].toLowerCase());
        }
        const m=/^wondershift bridge[ ·_-]+([0-9a-f]{12})$/i.exec(d.name||"");if(m)ids.add(m[1].toLowerCase());
      }
      for(const id of [...ids].sort())this.element(known,"option",id).value=id;
      known.onchange=()=>{if(known.value)mac.value=known.value;};
      const start=input(history,this.t("Platí od","Valid from"),"datetime-local",local(new Date()));
      this.element(history,"button",this.t("Přiřadit Bridge","Assign Bridge")).onclick=()=>{
        if(!mac.value||!start.value)return;
        const id=mac.value.toLowerCase().replace(/[:-]/g,""), at=new Date(start.value).toISOString();
        for(const other of data.profiles)for(const a of other.assignments||[])if(a.mac===id&&!a.to&&Date.parse(a.from)<Date.parse(at))a.to=at;
        p.assignments.push({mac:id,from:at,to:""});save();
      };
    };
    sel.value=this.profileEditId||"";if(sel.selectedIndex<0)sel.value="";
    sel.onchange=()=>{this.profileEditId=sel.value;show();};show();
  }

  periodChart(rides) {
    const {period, date} = this.filter;
    if (!["week", "month", "year"].includes(period)) return;
    const start = new Date(date + "T12:00:00");
    if (!Number.isFinite(start.getTime())) return;
    if (period === "week") start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    if (period !== "week") start.setDate(1);
    if (period === "year") start.setMonth(0);
    const count = period === "year" ? 12 : period === "week" ? 7 :
      new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    const bins = new Map();
    const cursor = new Date(start);
    const keyFor = day => this.dateKey(day).slice(0, period === "year" ? 7 : 10);
    for (let i = 0; i < count; i++) {
      bins.set(keyFor(cursor), {label: period === "year" ? String(i + 1) :
        String(cursor.getDate()), date: cursor.toLocaleDateString("cs-CZ",
          period === "year" ? {month: "long", year: "numeric"} : {}), km: 0, unknown: false});
      if (period === "year") cursor.setMonth(cursor.getMonth() + 1);
      else cursor.setDate(cursor.getDate() + 1);
    }
    for (const ride of rides) {
      if (!ride.start_at) continue;
      const bin = bins.get(keyFor(new Date(ride.start_at)));
      if (!bin) continue;
      if (Number.isFinite(ride.distance_km)) bin.km += ride.distance_km;
      else bin.unknown = true;
    }
    this.element(this.body, "strong", period === "year" ? "Kilometry po měsících" : "Kilometry po dnech");
    const chart = this.element(this.body, "div");
    chart.style.cssText = "display:flex;gap:1px;margin:8px 0 12px;min-width:0";
    const max = Math.max(1, ...Array.from(bins.values(), bin => bin.km));
    for (const bin of bins.values()) {
      const column = this.element(chart, "div");
      column.style.cssText = "flex:1;min-width:0;text-align:center;font-size:10px";
      column.title = bin.date + " · " + this.display(bin.km, "km") +
        (bin.unknown ? " · část jízd bez údaje o vzdálenosti" : "");
      const track = this.element(column, "div");
      track.style.cssText = "height:72px;display:flex;align-items:flex-end;border-bottom:1px solid var(--divider-color)";
      const bar = this.element(track, "div");
      bar.style.cssText = "width:100%;border-radius:2px 2px 0 0;background:var(--primary-color,#1596bc)";
      bar.style.height = (bin.km / max * 100) + "%";
      if (period !== "month" || bin.label === "1" || Number(bin.label) % 5 === 0) {
        this.element(column, "span", bin.label);
      }
    }
  }

  matches(ride) {
    const {period, date} = this.filter;
    const start = ride.start_at;
    if (period === "undated") return !(ride.has_timestamps ?? Boolean(start));
    if (period === "all") return true;
    if (!start) return false;
    const day = this.dateKey(new Date(start));
    if (period === "year") return day.slice(0, 4) === date.slice(0, 4);
    if (period === "month") return day.slice(0, 7) === date.slice(0, 7);
    if (period === "day") return day === date;
    const monday = new Date(date + "T12:00:00");
    monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
    const begin = this.dateKey(monday);
    monday.setDate(monday.getDate() + 7);
    return day >= begin && day < this.dateKey(monday);
  }

  editRequest(action, values = {}) {
    return this._hass.callWS({type: "wondershift_view/edit_ride", action, ...values});
  }

  rideEditor(rides, split = false) {
    if (!rides.length) return;
    const editor = this.element(this.body, "details");
    const heading=this.element(editor, "summary", split ? "Rozdělit jízdu" : "Upravit jízdy");
    if(!split){
      const info=this.element(heading,"button","ⓘ");info.type="button";info.style.marginInlineStart="24px";
      const message=this.t("View upravuje pouze vlastní databázi, zdrojové soubory archivu nemění. Pro trvalé odstranění jízdy odstraň její zdrojové soubory z archivu a obnov index.","View edits only its own database and does not change archive source files. To permanently remove a ride, delete its source files from the archive and refresh the index.");
      info.setAttribute("aria-label",this.t("Informace o úpravách jízd","About ride edits"));info.setAttribute("aria-expanded","false");
      const note=this.element(this.body,"div",message);note.hidden=true;editor.after(note);
      info.onclick=e=>{e.preventDefault();e.stopPropagation();note.hidden=!note.hidden;info.setAttribute("aria-expanded",String(!note.hidden));};
    }
    const controls = this.element(editor, "div");
    controls.className = "filters";
    const name = this.element(this.element(controls, "label", "Název "), "input");
    name.maxLength = 200;
    if (split) name.value = "Rozdělená jízda";
    const source = this.element(this.element(controls, "label", "Zdrojová jízda "), "select");
    for (const ride of rides) {
      this.element(source, "option", ride.start_at ? new Date(ride.start_at).toLocaleString("cs-CZ") : ride.id).value = ride.id;
    }
    const segment = this.element(this.element(controls, "label", "Segment "), "select");
    const start = this.element(this.element(controls, "label", split ? "Řez na bodu " : "Od bodu "), "input");
    const end = split ? document.createElement("input") : this.element(this.element(controls, "label", "Do bodu "), "input");
    for (const field of [start, end]) {
      field.type = "number";
      field.min = "1";
      field.step = "1";
    }
    const status = this.element(editor, "div");
    status.setAttribute("role", "status");
    const addActions = this.element(editor, "div");
    addActions.className = "filters";
    const ordered = this.element(editor, "ol");
    const actions = this.element(editor, "div");
    actions.className = "filters";
    const preview = document.createElement("div");
    const parts = [];
    let lines = [];
    const updateSegment = () => {
      const line = lines[Number(segment.value)] || [];
      start.min = split ? "2" : "1";
      start.max = String(Math.max(1, line.length - 1));
      end.max = String(line.length);
      start.value = String(split ? Math.max(2, Math.floor(line.length / 2)) : 1);
      end.value = String(line.length);
      if (split) save.disabled = line.length < 3;
    };
    const load = async () => {
      const key = source.value;
      lines = [];
      segment.replaceChildren();
      try {
        const result = await this.editRequest("tracks", {ride: key});
        if (source.value !== key || !editor.isConnected) return;
        lines = result;
        lines.forEach((line, i) => {
          if (line.length >= 2) this.element(segment, "option", `${i + 1} · ${line.length} bodů`).value = String(i);
        });
        updateSegment();
        status.textContent = segment.options.length ? "" : this.t("Zdroj nemá použitelnou trasu.","Source has no usable route.");
      } catch (error) {
        status.textContent = error.message || this.t("Trasou nelze načíst.","Could not load the route.");
      }
    };
    const redraw = () => {
      preview.replaceChildren();
      ordered.replaceChildren();
      parts.forEach((part, index) => {
        const row = this.element(ordered, "li", `${part.ride} · segment ${part.segment + 1} · body ${part.start + 1}–${part.end + 1} `);
        for (const [text, step] of [["Nahoru", -1], ["Dolů", 1], ["Odebrat", 0]]) {
          const button = this.element(row, "button", text);
          const target = index + step;
          button.disabled = target < 0 || target >= parts.length;
          button.onclick = () => {
            if (step) [parts[index], parts[target]] = [parts[target], parts[index]];
            else parts.splice(index, 1);
            redraw();
          };
        }
      });
    };
    const currentPart = () => ({
      ride: source.value, segment: Number(segment.value), start: Number(start.value) - 1, end: Number(end.value) - 1,
    });
    source.onchange = load;
    segment.onchange = updateSegment;
    editor.ontoggle = () => { if (editor.open && !lines.length) load(); };
    if (!split) {
      this.element(addActions, "button", "Přidat celou jízdu").onclick = () => {
        lines.forEach((line, i) => {
          if (line.length >= 2) parts.push({ride: source.value, segment: i, start: 0, end: line.length - 1});
        });
        redraw();
      };
      this.element(addActions, "button", "Přidat úsek").onclick = () => {
        const part = currentPart();
        if (!start.checkValidity() || !end.checkValidity() || part.start < 0 || part.end <= part.start ||
          part.end >= (lines[part.segment]?.length || 0)) {
          status.textContent = this.t("Zadej platný začátek a konec úseku.","Enter valid start and end points.");
          return;
        }
        parts.push(part);
        redraw();
      };
    }
    const chosen = () => split ? [{...currentPart(), start: 0, end: Number(start.value) - 1}] : parts;
    const previewButton = this.element(actions, "button", "Náhled");
    const sourcePreview = this.element(actions, "button", "Náhled zdrojové jízdy");
    editor.append(preview);
    const showPreview = async (sourceOnly) => {
      try {
        const input = sourceOnly || !parts.length && !split
          ? lines.flatMap((line, i) => line.length < 2 ? [] : [{
            ride: source.value, segment: i, start: 0, end: line.length - 1,
          }])
          : chosen();
        if (!input.length || (!sourceOnly && split && !start.checkValidity())) throw new Error(this.t("Vyber platný úsek.","Select a valid section."));
        const data = await this.editRequest("preview", {parts: input});
        const tracks = data.map_geojson.features.filter(item => item.properties.kind === "track")
          .map(item => ({points: item.geometry.coordinates, color: "#0277bd"}));
        status.textContent = `${split && !sourceOnly ? this.t("První část · ","First part · ") : ""}${this.display(data.summary.distance_km, "km")}`;
        await this.renderMap(preview, tracks, [], data.route_points || []);
      } catch (error) {
        status.textContent = error.message || this.t("Náhled nelze vytvořit.","Could not create preview.");
      }
    };
    previewButton.onclick = () => showPreview(false);
    sourcePreview.onclick = () => showPreview(true);
    const save = this.element(actions, "button", split ? "Rozdělit a uložit" : "Uložit jako upravenou jízdu");
    save.onclick = async () => {
      if (!chosen().length || !name.value.trim() || (split && !start.checkValidity())) {
        status.textContent = this.t("Zadej název a vyber platný úsek.","Enter a name and select a valid section.");
        return;
      }
      save.disabled = true;
      try {
        await this.editRequest(split ? "split" : "save", {name: name.value, parts: chosen()});
        if (split) this.navigate(this.viewPath("book_path", "jizdy"));
        else editor.open = false;
        status.textContent = this.t("Úprava byla uložena.","Edit saved.");
      } catch (error) {
        status.textContent = error.message || this.t("Úpravu nelze uložit.","Could not save edit.");
      } finally {
        save.disabled = false;
      }
    };
  }

  detail() {
    this.element(this.body, "button", "Zpět do knihy jízd").onclick =
      () => this.navigate(this.viewPath("book_path", "jizdy"));
    const summary = this.state?.attributes.summary;
    if (!summary) {
      this.element(this.body, "div", "Vyber jízdu v knize jízd.");
      return;
    }
    this.element(this.body, "strong", summary.start_at ? new Date(summary.start_at).toLocaleString(this.t("cs-CZ","en-US")) : this.state.state);
    this.element(this.body, "div", `${this.display(summary.distance_km, "km")} (${summary.distance_source || "—"}) · ${this.duration(summary.duration_s)}`);
    this.element(this.body, "div", `GPS ${this.display(summary.distance_gps_km, "km")} · Odometr ${this.display(summary.odo_start_km, "km")} → ${this.display(summary.odo_end_km, "km")}`);
    if(summary.activity_types?.length)this.element(this.body,"div",this.t("Typ aktivity: ","Activity type: ")+summary.activity_types.map(name=>categoryLabel(name,(a,b)=>this.t(a,b))).join(" / "));
    const ride={...summary,id:this.state.state};
    // Jeden přehled pro všechny uživatele; editace zůstává pouze administrátorům.
    linksPanel(this.body,this._hass,ride,this._hass.states["sensor.wondershift_view_kniha_jizd"]?.attributes?.rides||[],()=>{},(a,b)=>this.t(a,b),this.state.attributes.linked_sources||[]);
    const identity = this.rideIdentity(ride);
    const pdata=profileData(this._hass);
    if(this._hass.user?.is_admin && pdata.profiles.length){
      const label=this.element(this.body,"label",this.t("Přiřadit jízdu","Assign ride")+" ");
      const select=this.element(label,"select");
      this.element(select,"option",this.t("Automaticky","Automatic")).value="";
      for(const p of pdata.profiles)this.element(select,"option",p.name).value=p.id;
      select.value=pdata.overrides?.[ride.id]||"";
      const error=this.element(label,"span");
      select.onchange=async()=>{
        const data=structuredClone(pdata);
        if(select.value)data.overrides[ride.id]=select.value;else delete data.overrides[ride.id];
        try{await this._hass.callWS({type:"wondershift_view/vehicle_profiles",data});}catch(e){error.textContent=e.message;}
      };
    }
    if (identity) this.element(this.body, "div", identity);
    const attributes = this.state.attributes;
    if (attributes.name) this.element(this.body, "strong", `${attributes.name} · Upravená`);
    if (this._hass.user?.is_admin) {
      if (!attributes.edit_id) this.rideEditor([{id: this.state.state, start_at: summary.start_at}], true);
      else {
        const undo = this.element(this.body, "button", "Vrátit úpravu");
        const status = this.element(this.body, "div");
        status.setAttribute("role", "status");
        undo.onclick = async () => {
          if (!window.confirm(this.t("Vrátit tuto úpravu a znovu zobrazit původní jízdy?","Undo this edit and show the original rides again?"))) return;
          undo.disabled = true;
          try {
            await this.editRequest("undo", {edit_id: attributes.edit_id});
            this.navigate(this.viewPath("book_path", "jizdy"));
          } catch (error) {
            status.textContent = error.message || this.t("Úpravu nelze vrátit.","Could not undo edit.");
            undo.disabled = false;
          }
        };
      }
    }
    const features = attributes.map_geojson?.features || [];
    const tracks = features.filter(item => item.properties.kind === "track")
      .map(item => ({points: item.geometry.coordinates, color: "#0277bd"}));
    const allMeta=attributes.parameters||{};
    const showUnknown=localStorage.getItem("wondershift-show-unknown-fit")==="true";
    if(Object.keys(allMeta).some(unknownSportKey)){
      const wrap=this.element(this.body,"label");
      const toggle=this.element(wrap,"input");toggle.type="checkbox";toggle.checked=showUnknown;
      wrap.append(" "+this.t("Zobrazovat neznámé parametry FIT","Show unknown FIT fields"));
      toggle.onchange=()=>{localStorage.setItem("wondershift-show-unknown-fit",String(toggle.checked));this.render();};
    }
    const available=k=>showUnknown||!unknownSportKey(k);
    const markers = features.filter(item => item.properties.kind !== "track" && available(item.properties.kind) && !(/^(min|max)_param:/.test(item.properties.kind)&&eventKey(item.properties.kind)))
      .map(item=>{
        const kind=item.properties.kind;
        const split=kind.match(/^(min|max)_param:(.*)$/);
        if(!split||!allMeta[split[2]])return item;
        const key=split[2],info=allMeta[key],label=sportLabel(key,info.label,(a,b)=>this.t(a,b));
        if(label===info.label)return item;
        return {...item,properties:{...item.properties,Název:(split[1]==="min"?"Min. ":"Max. ")+label}};
      });
    const charts = this.state.attributes.charts || {};
    const parameterSeries=Object.fromEntries(Object.entries(attributes.parameter_series||{}).filter(([k])=>available(k)));
    const meta=Object.fromEntries(Object.entries(allMeta).filter(([k])=>available(k)).map(([k,v])=>[k,{...v,label:sportLabel(k,v.label,(a,b)=>this.t(a,b))}]));
    const speedLabel=this.element(this.body,"label",this.t("Rychlost","Speed")+" ");
    const speedMode=this.element(speedLabel,"select");
    for(const [id,label] of [["auto",this.t("Automaticky (CAN → GPS)","Automatic (CAN → GPS)")],["can","CAN"],["gps","GPS"],["both",this.t("Porovnání CAN/GPS","Compare CAN/GPS")]])
      this.element(speedMode,"option",label).value=id;
    speedMode.value=localStorage.getItem("wondershift-speed")||"auto";
    speedMode.onchange=()=>{localStorage.setItem("wondershift-speed",speedMode.value);this.render();};
    const speedKeys=speedMode.value==="both"?["can","gps"]:speedMode.value==="auto"?["speed_auto"]: [speedMode.value];
    const speedSeries={...charts,...parameterSeries};
    if(!speedSeries.speed_auto?.length) speedSeries.speed_auto=charts.can?.length?charts.can:charts.gps;
    const graphOptions=[
        ...speedKeys.map(k=>[k,meta[k]?.label||(k==="speed_auto"?this.t("Rychlost CAN / GPS","Speed CAN / GPS"):k==="can"?this.t("Rychlost CAN","Speed CAN"):this.t("Rychlost GPS","Speed GPS")),"km/h"]),
        ["rpm",this.t("Otáčky","RPM"),"rpm"],
        ["height",meta.height?.label||this.t("Nadmořská výška","Elevation"),"m"],
        ...Object.entries(meta).filter(([k])=>!["can","gps","speed_auto","rpm","height"].includes(k)).map(([k,v])=>[k,v.label,v.unit])];
    if(!speedSeries.height?.length && charts.elevation?.length) graphOptions.push(["elevation",this.t("Nadmořská výška","Elevation"),"m"]);
    const selectedSpeed= speedKeys.flatMap(k=>speedSeries[k]||[]);
    if(selectedSpeed.length) this.element(this.body,"div",this.t("Max. rychlost","Max speed")+" · "+this.display(selectedSpeed.reduce((m,p)=>Math.max(m,p[1]),-Infinity),"km/h"));
    const choice = (parent, key, label, defaultValue, update) => {
      const row = this.element(parent, "label");
      const input = this.element(row, "input");
      input.type = "checkbox";
      const storageKey = `wondershift-analysis-${key}`;
      const legacyKey=legacySportKey(key);
      input.checked = (localStorage.getItem(storageKey) ?? (legacyKey!==key?localStorage.getItem(`wondershift-analysis-${legacyKey}`):null) ?? String(defaultValue)) === "true";
      row.append(this.t(label,Object.hasOwn(UI_EN,label)?UI_EN[label]:label));
      input.onchange = () => {
        localStorage.setItem(storageKey, String(input.checked));
        update();
      };
      return input;
    };
    const laps=features.filter(m=>m.properties.kind==="lap").sort((a,b)=>Date.parse(a.properties.Čas)-Date.parse(b.properties.Čas));
    const pairs=pairLapNotes(features);
    const notes=attributes.ride_notes||[];
    const rows=(attributes.route_points||[]).filter(r=>r[6]);
    if(rows.length||laps.length||notes.length){
      const admin=this._hass.user?.is_admin;
      const panel=this.element(this.body,"details");panel.open=Boolean(this.notesOpen);panel.ontoggle=()=>{this.notesOpen=panel.open;};
      this.element(panel,"summary",this.t("Poznámky k jízdě","Ride notes"));
      const status=this.element(panel,"div");status.setAttribute("role","status");
      let busy=false;
      // Jeden WS zápis v daném okamžiku; zrušení formuláře neodesílá požadavek.
      const act=async(action,extra)=>{
        if(busy)return false;busy=true;
        try{await this.editRequest(action,{ride:ride.id,...extra});status.textContent=this.t("Uloženo","Saved");return true;}
        catch(e){status.textContent=e.message;return false;}finally{busy=false;}
      };
      const field=(parent,title,value="",max=0)=>{
        const wrap=this.element(parent,"label",title+" ");const input=this.element(wrap,"input");input.value=value;
        if(max)input.maxLength=max;return input;
      };
      const editor=(parent,existing,extra,onDone)=>{
        const box=this.element(parent,"div");box.className="note-fields";
        const label=field(box,this.t("Značka","Label"),existing?.label||"",16);
        const note=field(box,this.t("Poznámka","Note"),existing?.text||"",300);
        const buttons=this.element(box,"div");buttons.className="filters";
        this.element(buttons,"button",this.t("Uložit","Save")).onclick=async()=>{
          if(!label.value.trim())return;
          if(await act(existing?"note_edit":"note",{...extra,label:label.value,text:note.value}))onDone();
        };
        this.element(buttons,"button",this.t("Zrušit","Cancel")).onclick=onDone;
        return box;
      };
      // Obecná poznámka k ručně vybranému bodu, bez předpokladu vazby na LAP.
      if(admin&&rows.length){
        const manual=this.element(panel,"details");this.element(manual,"summary",this.t("Přidat poznámku k bodu","Add point note"));
        const form=this.element(manual,"div");form.className="note-fields";
        const segment=field(form,this.t("Segment","Segment"),rows[0][6][1]);segment.type="number";segment.min=1;
        const index=field(form,this.t("Bod","Point"),rows[0][6][2]);index.type="number";index.min=1;
        const label=field(form,this.t("Značka","Label"),"",16),text=field(form,this.t("Poznámka","Note"),"",300);
        this.element(form,"button",this.t("Přidat poznámku","Add note")).onclick=()=>act("note",{segment:Number(segment.value),point:Number(index.value),label:label.value,text:text.value});
      }
      const used=new Set();
      const items=laps.map((m,i)=>{
        const p=m.properties,note=notes.find(n=>n.id===pairs.get(m)?.properties.note_id);
        if(note)used.add(note.id);
        return {lap:p,number:i+1,note,time:p.Čas,ref:p.point_ref};
      });
      for(const note of notes)if(!used.has(note.id))items.push({note,time:note.display_time||note.time,ref:[note.source,note.segment,note.point]});
      items.sort((a,b)=>(Date.parse(a.time)||0)-(Date.parse(b.time)||0));
      for(const item of items){
        const {lap,note,time,ref}=item,line=this.element(panel,"div");line.className="note-row";
        const title=[lap?"LAP "+item.number:this.t("Poznámka","Note"),time?new Date(time).toLocaleTimeString():null,ref?ref.slice(1).join("/"):null].filter(Boolean).join(" · ");
        this.element(line,"strong",title);
        if(note)this.element(line,"div",note.label+(note.text?" · "+note.text:""));
        if(!admin)continue;
        const actions=this.element(line,"div");actions.className="filters";
        let form=null;
        const startEdit=()=>{
          if(form)return;actions.style.display="none";
          form=editor(line,note,note?{note_id:note.id}:{point_source:ref[0],segment:ref[1],point:ref[2],lap_time:lap.lap_time},()=>{form.remove();form=null;actions.style.display="";});
        };
        if(note||ref&&lap?.lap_time)this.element(actions,"button",note?this.t("Upravit","Edit"):this.t("Přidat poznámku","Add note")).onclick=startEdit;
        if(note)this.element(actions,"button",this.t("Odstranit","Delete")).onclick=()=>{if(window.confirm(this.t("Odstranit poznámku?","Delete note?")))act("note_delete",{note_id:note.id});};
      }
    }
    const mapDetails=this.element(this.body,"details");
    this.element(mapDetails,"summary",this.t("Vybrat značky na mapě","Select map markers"));
    const mapControls = this.element(mapDetails, "fieldset");
    const map = this.element(this.body, "div");map.className="analysis-map";
    map.addEventListener("wondershift-map-ready", event => { map.exportMap = event.detail; });
    const selectedMarkers = new Map();
    const visibleMarkers = () => mergeLapMarkers(markers.filter(item => selectedMarkers.get(item.properties.kind)?.checked),pairs);
    const samples = this.state.attributes.route_points || [];
    // Tlačítko má původní dostupnost i callback. Replay jej jen přesune
    // vedle volby režimu; při neplatné délce zůstane v původním místě.
    let open3d=null;
    if(summary.has_timestamps && samples.some(p=>p[2])){
      const open=this.element(this.body,"button","3D Replay");open3d=open;
      open.onclick=()=>this.openRideReplay(open,{summary,samples,tracks,series:speedSeries,meta,events:markers.filter(m=>eventKinds.includes(m.properties.kind))});
    }
    const valueSwitch=choice(mapDetails,"map-marker-values",this.t("Zobrazovat hodnoty u značek","Show marker values"),true,()=>drawMap());
    // Barva je pouze lokální prezentační preference; původní tracks pro 3D
    // a datové exporty zůstávají nedotčené, grafické exporty mají stejnou barvu jako mapa.
    const colorKey="wondershift-analysis-route-color";
    const appearance={color:routeColor(localStorage.getItem(colorKey)),change:color=>{
      appearance.color=routeColor(color);localStorage.setItem(colorKey,appearance.color);drawMap();
    }};
    const mapTracks=()=>tracks.map(track=>({...track,color:appearance.color}));
    const drawMap = () => this.renderMap(map, mapTracks(), visibleMarkers(), samples, [], valueSwitch.checked,tracks.length?appearance:null);
    for(const key of ["min_speed_can","max_speed_can","min_speed_gps","max_speed_gps","min_param:speed_auto","max_param:speed_auto"]){
      const auto=key.endsWith("speed_auto");
      if((speedMode.value==="both"&&!auto)||(speedMode.value==="auto"&&auto)||(["can","gps"].includes(speedMode.value)&&key.endsWith("_"+speedMode.value))) continue;
      const i=markers.findIndex(m=>m.properties.kind===key);if(i>=0)markers.splice(i,1);
    }
    const markerChoices=[...new Map(markers.map(m=>[m.properties.kind,m.properties])).values()];
    for(const group of groupedParameters(markerChoices,p=>p.kind,(a,b)=>this.t(a,b))){
      const section=this.element(mapControls,"details");section.className="parameter-group";
      section.open=["route","gps","moto"].includes(group.id);
      this.element(section,"summary",group.label);
      for(const properties of group.items){
        const kind=properties.kind;
        selectedMarkers.set(kind,choice(section,`map-${kind}`,properties.Název||kind,["start","finish","lap","note"].includes(kind),drawMap));
      }
    }
    mapControls.hidden = selectedMarkers.size === 0;
    drawMap();
    if (tracks.length) {
      // Exportní sekce je výchozí sbalená; 3D Replay zůstává samostatně.
      const exportDetails=this.element(this.body,"details");exportDetails.className="analysis-export";
      this.element(exportDetails,"summary",this.t("Export","Export"));
      const exports = this.element(exportDetails, "div");
      exports.className = "filters";
      const title = String(this.state.state).split("/").at(-1);
      const status = this.element(exportDetails, "div");
      status.setAttribute("role", "status");
      const includeCharts = this.element(this.element(exports, "label"), "input");
      includeCharts.type = "checkbox";
      includeCharts.parentElement.append(" "+this.t("Přidat zobrazené grafy","Include displayed charts"));
      const detailLevel = this.printDetailSelect(exports);
      for (const format of ["gpx", "geojson", "jpg", "pdf", "map-pdf"]) {
        const button = this.element(exports, "button", format === "map-pdf" ? this.t("Mapa A4 · PDF","A4 map · PDF") : this.t("Stáhnout","Download")+" "+format.toUpperCase());
        button.onclick = async () => {
          button.disabled = true;
          const mapOnly = format === "map-pdf";
          const report = format === "jpg" || format === "pdf" || mapOnly;
          status.textContent = report ? this.t("Připravuji grafický export…","Preparing graphical export…") : "";
          try {
            const lines = [
              `Start: ${summary.start_at ? new Date(summary.start_at).toLocaleString(this.t("cs-CZ","en-US")) : "—"}`,
              `${this.t("Doba","Duration")}: ${this.duration(summary.duration_s)}`,
              `${this.t("Délka","Distance")}: ${this.display(summary.distance_km, "km")}`,
            ];
            const blob = mapOnly
              ? await exportRoutePdf(map.exportBase, mapTracks(), visibleMarkers(), lines, Number(detailLevel.value), false, this.t("cs-CZ","en-US"))
              : report ? await exportRideReport(format, map.exportMap, mapTracks(), visibleMarkers(), lines,
                includeCharts.checked ? graphPanel.querySelectorAll(":scope > svg") : [], Boolean(map.exportLiveTiles), this.t("cs-CZ","en-US"))
                : exportTrack(format, tracks, samples, title,mergeLapMarkers(markers.filter(m=>eventKinds.includes(m.properties.kind)),pairs));
            const filename=nextExportName(Date.parse(summary.start_at),mapOnly?"MAP_A4":report?"REPORT":"RIDE",mapOnly?"pdf":format);
            downloadOptions(status,blob,filename,this._hass,(a,b)=>this.t(a,b));
          } catch (error) {
            console.warn("WonderShift View: export", error);
            status.textContent = this.t("Soubor se nepodařilo vytvořit.","Could not create file.");
          } finally {
            button.disabled = false;
          }
        };
      }
    }
    const graphDetails=this.element(this.body,"details");
    this.element(graphDetails,"summary",this.t("Vybrat parametry grafů","Select chart parameters"));
    const graphControls = this.element(graphDetails, "fieldset");
    // Jedna zapamatovaná osa pro všechny časované grafy. Pokud daná jízda
    // nemá měřitelnou vzdálenost, čas zůstává dostupný a preference se nepřepisuje.
    const gpsTimeline=distanceTimeline(timedRoute(samples,Date.parse(summary.start_at)));
    const graphDistance=chartDistance(summary,speedSeries["moto:ODO_KM"],gpsTimeline);
    const axisLabel=this.element(graphDetails,"label",this.t("Osa X ","X axis "));axisLabel.className="analysis-axis";
    const axisSelect=this.element(axisLabel,"select");
    this.element(axisSelect,"option",this.t("Čas","Time")).value="time";
    const distanceOption=this.element(axisSelect,"option",this.t("Vzdálenost","Distance")+(graphDistance?" ("+graphDistance.source+")":""));
    distanceOption.value="distance";distanceOption.disabled=!graphDistance;
    axisSelect.value=graphDistance&&localStorage.getItem("wondershift-graph-axis")==="distance"?"distance":"time";
    axisSelect.disabled=!graphDistance;
    const graphPanel = this.element(this.body, "div");
    const selectedGraphs = new Map();
    let seek=()=>{};
    const chosenGraphs=()=>graphOptions.filter(([key])=>selectedGraphs.get(key)?.checked);
    const drawGraphs = () => {this.drawGraphs(graphPanel, speedSeries, summary,chosenGraphs(), t=>seek(t),
      axisSelect.value==="distance"?graphDistance:null);this.replayRefresh?.();};
    // Změna osy překreslí pouze grafy; aktuální čas i běžící Replay zůstanou.
    axisSelect.onchange=()=>{localStorage.setItem("wondershift-graph-axis",axisSelect.value);drawGraphs();};
    for(const group of groupedParameters(graphOptions.filter(([key])=>speedSeries[key]?.length),p=>p[0],(a,b)=>this.t(a,b))){
      const section=this.element(graphControls,"details");section.className="parameter-group";
      section.open=["gps","moto"].includes(group.id);
      this.element(section,"summary",group.label);
      for(const [key,label] of group.items)selectedGraphs.set(key,choice(section,`graph-${key}`,label,["can","gps","speed_auto","rpm","height","elevation"].includes(key),drawGraphs));
    }
    graphDetails.hidden = axisLabel.hidden = selectedGraphs.size === 0;
    drawGraphs();
    seek=this.replay(map,graphPanel,summary,samples,speedSeries,chosenGraphs,graphDistance,open3d);
    // Při otočení telefonu přepočítat pouze rozměry plotů, nikoli data/cursor.
    if(typeof ResizeObserver!=="undefined"){
      let lastWidth=graphPanel.clientWidth;
      this.graphResize=new ResizeObserver(()=>{
        const width=graphPanel.clientWidth;if(!width||width===lastWidth)return;
        lastWidth=width;for(const svg of graphPanel.querySelectorAll(":scope > svg"))layoutChart(svg,width);
      });this.graphResize.observe(graphPanel);
    }
  }

  sampleGap(series) {
    const gaps=[];
    for(let i=1;i<(series?.length||0);i++){const d=series[i][0]-series[i-1][0];if(d>0)gaps.push(d);}
    gaps.sort((a,b)=>a-b);
    return Math.max(10,Math.min(120,(gaps[Math.floor(gaps.length/2)]||0)*3));
  }

  drawGraphs(panel, charts, summary, options, seek, distance=null) {
    panel.replaceChildren();
    for (const [key, label, unit] of options) {
      if (key === "elevation") {
        this.elevationChart(panel, charts.elevation, summary.distance_gps_km);
        continue;
      }
      const series = charts[key];
      if (!series?.length) continue;
      const max = series.reduce((peak, point) => Math.max(peak, point[1]), -Infinity);
      const min = series.reduce((peak, point) => Math.min(peak, point[1]), Infinity);
      this.element(panel, "strong", `${label} · max. ${this.display(max, unit)}`);
      const duration = Math.max(1, summary.duration_s || 0, series.at(-1)[0]);
      const segments=[], gap=this.sampleGap(series);
      for(const point of series){
        if(!segments.length||point[0]-segments.at(-1).at(-1)[0]>gap)segments.push([]);
        segments.at(-1).push(point);
      }
      // Časové mezery rozdělit před projekcí: zastávky mají stejnou souřadnici X,
      // ale původní hodnoty i čas zůstávají a při kliknutí se opět vrací čas.
      if(distance)this.lineChart(panel,segments.map(line=>line.map(([t,v])=>[distance.atDistance(t),v])),
        label,"km",unit,distance.total,Math.min(0,min),Math.max(1,max),1000,
        d=>seek(d<=0?0:d>=distance.total?duration:distance.atTime(d)),"distance",key);
      else this.lineChart(panel, segments, label, "min", unit, duration, Math.min(0,min), Math.max(1, max), 60, seek,"time",key);
    }
  }

  elevationChart(panel, segments, distanceKm) {
    let low = Infinity;
    let high = -Infinity;
    let end = 0;
    for (const segment of segments) {
      for (const [km, height] of segment) {
        low = Math.min(low, height);
        high = Math.max(high, height);
        end = Math.max(end, km);
      }
    }
    if (!Number.isFinite(low)) return;
    const label = "Nadmořská výška";
    this.element(panel, "strong", `${label} · ${this.display(low, "m")} ${this.t("až","to")} ${this.display(high, "m")}`);
    const padding = low === high ? 1 : 0;
    this.lineChart(panel, segments, label, "km", "m", Math.max(0.001, distanceKm || 0, end),
      low - padding, high + padding);
  }

  lineChart(panel, segments, label, xUnit, yUnit, end, low, high, xDivisor = 1, seek = null, replayAxis="time", replayKey=null) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `${label} (${yUnit}), vodorovná osa ${xUnit}`);
    // Pro časovaný graf vyhradíme 24 px nad plotem: kurzor nekrývá data
    // ani popisky os. Výška putuje i do exportního klonu.
    const top=seek?24:0;
    svg.dataset.chartHeight=String(190+top);
    svg.style.cssText = `display:block;width:100%;height:${190+top}px;margin-bottom:12px`;
    panel.append(svg);
    const axis=niceAxis(low,high,{integer:["rpm","m","bpm","km/h","W","%"].includes(yUnit)&&high-low>=4});
    low=axis.low;high=axis.high;
    const timeAxis=niceAxis(0,end/xDivisor,{target:4,integer:end/xDivisor>=4});
    const locale=this.t("cs-CZ","en-US");
    const formatY=new Intl.NumberFormat(locale,{maximumFractionDigits:axis.digits});
    const formatX=new Intl.NumberFormat(locale,{maximumFractionDigits:timeAxis.digits});
    const maxLabel=Math.max(...axis.ticks.map(v=>(formatY.format(v)+" "+yUnit).length));
    const left=Math.max(64,Math.min(190,maxLabel*7+10));
    const plot = document.createElementNS(svg.namespaceURI, "svg");
    plot.dataset.left=String(left);
    plot.setAttribute("x", String(left));
    plot.setAttribute("y", String(12+top));
    // Šířka vnořeného plotu je nastavena číslem funkcí layoutChart, nikdy CSS calc().
    plot.setAttribute("height", "140");
    plot.setAttribute("viewBox", "0 0 1000 140");
    plot.setAttribute("preserveAspectRatio", "none");
    svg.append(plot);
    const node = (parent, tag, attributes, content) => {
      const child = document.createElementNS(svg.namespaceURI, tag);
      for (const [key, value] of Object.entries(attributes)) child.setAttribute(key, value);
      if (content !== undefined) child.textContent = content;
      parent.append(child);
      return child;
    };
    for (const value of axis.ticks) {
      const y=140*(high-value)/(high-low);
      node(plot,"line",{x1:0,x2:1000,y1:y,y2:y,stroke:"var(--divider-color, #c4c9cc)","vector-effect":"non-scaling-stroke"});
      node(svg,"text",{x:left-5,y:y+16+top,"text-anchor":"end",fill:"currentColor","font-size":11},`${formatY.format(value)} ${yUnit}`).dataset.axisY="1";
    }
    node(plot,"path",{d:"M0 0V140H1000",fill:"none",stroke:"currentColor","vector-effect":"non-scaling-stroke"});
    // Kraj osy vždy uvést i když neleží na kulatém dílku (např. 8,87 km).
    // Čas zůstává v sekundách; pouze popisek se formátuje v minutách/kilometrech.
    const exact=end/xDivisor;
    const finalFormat=new Intl.NumberFormat(locale,{maximumFractionDigits:xUnit==="km"?(exact<.01?4:2):1});
    const ticks=timeAxis.ticks.filter(v=>v>=0&&v<exact-1e-9);
    ticks.push(exact);
    for(const value of ticks){
      const fraction=value*xDivisor/end,last=value===exact;
      node(svg,"text",{y:173+top,"text-anchor":fraction===0?"start":last?"end":"middle",fill:"currentColor","font-size":11},
        `${(last?finalFormat:formatX).format(value)} ${xUnit}`).dataset.axisX=String(fraction);
    }
    for (const segment of segments) {
      const vertices = segment.map(([x, y]) => [
        (1000 * x / end).toFixed(2), (140 * (high - y) / (high - low)).toFixed(2),
      ]);
      if (vertices.length === 1) {
        node(plot, "line", {x1: vertices[0][0], x2: vertices[0][0], y1: vertices[0][1], y2: vertices[0][1],
          stroke: "var(--primary-color, #1596bc)", "stroke-linecap": "round", "stroke-width": 4,
          "vector-effect": "non-scaling-stroke"});
      } else if (vertices.length) {
        node(plot, "polyline", {points: vertices.map(vertex => vertex.join(",")).join(" "),
          fill: "none", stroke: "var(--primary-color, #1596bc)", "stroke-width": 1.6,
          "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke"});
      }
    }
    if(seek){
      const cursor=node(plot,"line",{x1:0,x2:0,y1:0,y2:140,stroke:"#e09b32","stroke-width":2,"vector-effect":"non-scaling-stroke"});
      cursor.dataset.replayDuration=String(end);
      cursor.dataset.replayAxis=replayAxis;
      cursor.dataset.replayKey=replayKey||"";
      cursor.dataset.xDivisor=String(xDivisor);cursor.dataset.xUnit=xUnit;
      // Pevné dva sloupce X/Y nad grafem; šířka i písmo nezávisí na
      // okamžitém vzorku. Rezerva vychází z celého rozsahu os a jednotek.
      const pill=node(svg,"g",{"pointer-events":"none",visibility:"hidden"});
      pill.dataset.cursorLabel="1";
      const fullX=new Intl.NumberFormat(locale,{minimumFractionDigits:xUnit==="km"?3:2,maximumFractionDigits:xUnit==="km"?3:2}).format(end/xDivisor);
      pill.dataset.characters=String(Math.max(16,3+fullX.length+1+xUnit.length,
        5+this.display(low,yUnit).length,5+this.display(high,yUnit).length));
      node(pill,"rect",{x:0,y:2,width:1,height:23,rx:4,fill:"#fff0d6",stroke:"#e09b32","stroke-width":.6});
      for(const field of ["X","Y"])node(pill,"text",{x:0,y:17,"text-anchor":"start",fill:"#151515","font-size":11,"font-variant-numeric":"tabular-nums"},field+": —");
      plot.addEventListener("click",event=>{const rect=plot.getBoundingClientRect();if(rect.width)seek(Math.max(0,Math.min(end,(event.clientX-rect.left)/rect.width*end)));});
      plot.style.cursor="crosshair";
    }
    layoutChart(svg,panel.clientWidth||320);
  }

  replay(map,panel,summary,samples,series,chosen,graphDistance=null,open3d=null) {
    const start=Date.parse(summary.start_at),duration=summary.duration_s;
    if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0) return ()=>{};
    const points=samples.filter(p=>Number.isFinite(Date.parse(p[2]))).map(p=>[(Date.parse(p[2])-start)/1000,p]).sort((a,b)=>a[0]-b[0]);
    const timeline=distanceTimeline(timedRoute(samples,start));
    // Změna pouze stromu UI: původní časování, slider i režimy se nemění.
    const box=document.createElement("div");box.className="replay-controls";map.after(box);
    const row=this.element(box,"div");row.className="replay-row";
    const play=this.element(row,"button",this.t("Přehrát","Play"));play.className="replay-play";
    const seekBox=this.element(row,"div");seekBox.className="replay-seek";
    const clock=this.element(seekBox,"span");clock.className="replay-clock";
    const slider=this.element(seekBox,"input");slider.type="range";slider.min="0";slider.max=String(duration);slider.step="0.1";slider.value="0";slider.setAttribute("aria-label",this.t("Čas jízdy","Ride time"));
    const mode=this.element(box,"div");mode.className="replay-row replay-mode";
    const speed=this.element(mode,"select");for(const rate of [.25,.5,1,2,5,10,30,60,120,240])this.element(speed,"option",rate+"×").value=String(rate);
    for(const n of [60,120,300])this.element(speed,"option",this.t("Délka","Duration")+" "+n/60+" min").value="duration:"+n;
    for(const n of [60,120,300])this.element(speed,"option",this.t("Podle vzdálenosti","By distance")+" "+n/60+" min").value="linear:"+n;
    speed.value=localStorage.getItem("wondershift-replay2d-rate")||"1";if(!speed.value)speed.value="1";
    speed.onchange=()=>localStorage.setItem("wondershift-replay2d-rate",speed.value);
    if(open3d)mode.append(open3d);
    const values=this.element(box,"div");values.className="replay-values";
    // Buňky vytváříme jen při změně výběru, nikoli při každém 100ms kroku.
    let fields=[];
    let timer=null,at=0,last=0;
    const tolerances=new Map([points,...Object.values(series).filter(Array.isArray)].map(list=>[list,this.sampleGap(list)/2]));
    const nearest=(list,t)=>{
      if(!list?.length)return null;
      let lo=0,hi=list.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(list[mid][0]<=t)lo=mid+1;else hi=mid;}
      const a=list[Math.max(0,lo-1)], b=list[Math.min(list.length-1,lo)];
      const result=Math.abs(a[0]-t)<=Math.abs(b[0]-t)?a:b;
      return Math.abs(result[0]-t)<=(tolerances.get(list)||5)?result:null;
    };
    const stop=(flush=true)=>{const was=timer!==null;if(was)clearInterval(timer);timer=null;this.replay2dPlaying=false;play.textContent=this.t("Přehrát","Play");if(was&&flush)this.flushReplayRefresh();};
    const update=(t)=>{
      at=Math.max(0,Math.min(duration,t));slider.value=String(at);clock.textContent=new Date(start+at*1000).toLocaleTimeString();
      const selected=chosen().filter(([key])=>key!=="elevation");
      if(fields.length!==selected.length||selected.some(([key],i)=>fields[i]?.key!==key)){
        values.replaceChildren();
        fields=selected.map(([key,label,unit])=>{
          const cell=this.element(values,"div");cell.className="replay-value";
          this.element(cell,"div",label).className="replay-value-label";
          const number=this.element(cell,"span");number.className="replay-value-number";
          return {key,unit,number};
        });
      }
      const current=new Map();
      for(const {key,unit,number} of fields){
        const sample=nearest(series[key],at);const source=key==="speed_auto"&&sample?(nearest(series.can,sample[0])?.[0]===sample[0]?" (CAN)":" (GPS)"):"";
        const value=this.display(sample?.[1],unit);current.set(key,value);
        const display=value+source;
        if(number.textContent!==display){number.textContent=display;number.title=display;}
      }
      for(const cursor of panel.querySelectorAll("[data-replay-duration]")){
        // Oranžový kurzor používá přímo tutéž projekci jako vykreslené hodnoty.
        const position=cursor.dataset.replayAxis==="distance"&&graphDistance?graphDistance.atDistance(at):at;
        const x=1000*Math.max(0,Math.min(1,position/Number(cursor.dataset.replayDuration)));
        cursor.setAttribute("x1",x);cursor.setAttribute("x2",x);
        // X je shodný s polohou kurzoru, Y je původní vzorek vybraný stejnou
        // tolerancí jako pod mapou; při mezeře zobrazit pomlčku, ne interpolaci.
        const unit=cursor.dataset.xUnit, actual=x/1000*Number(cursor.dataset.replayDuration)/Number(cursor.dataset.xDivisor);
        const formatted=new Intl.NumberFormat(this.t("cs-CZ","en-US"),{maximumFractionDigits:unit==="km"?3:2}).format(actual);
        positionChartCursor(cursor.parentElement.parentElement,`X: ${formatted} ${unit}`,`Y: ${current.get(cursor.dataset.replayKey)||"—"}`);
      }
      const row=nearest(points,at)?.[1];
      map.exportMap?.getContainer().dispatchEvent(new CustomEvent("wondershift-replay-position",{detail:row?[row[1],row[0]]:null}));
    };
    slider.oninput=()=>{stop();update(Number(slider.value));};
    play.onclick=()=>{if(timer!==null){stop();return;}if(at>=duration)update(0);last=performance.now();this.replay2dPlaying=true;play.textContent=this.t("Pauza","Pause");timer=setInterval(()=>{if(!box.isConnected){stop();return;}const now=performance.now();update(advanceReplay(speed.value,timeline,at,(now-last)/1000,0,duration));last=now;if(at>=duration)stop();},100);};
    map.addEventListener("wondershift-map-ready",()=>update(at));
    map.addEventListener("wondershift-seek",e=>{const t=Date.parse(e.detail);if(Number.isFinite(t)){stop();update((t-start)/1000);}});
    this.replayStop=()=>{stop(false);this.replayRefresh=null;};
    this.replayRefresh=()=>update(at);
    update(0);
    return t=>{stop();update(t);};
  }

  disconnectedCallback(){this.disposeReplays();this.seen=false;this.pendingReplayRefresh=false;this.pendingSettingsRefresh=false;}

  static getStubConfig() { return {mode: "book"}; }

  static getConfigElement() {
    return document.createElement("wondershift-view-editor");
  }

  getCardSize() { return 5; }
}

class WonderShiftViewEditor extends HTMLElement {
  setConfig(config) {
    this.config = config;
    this.innerHTML = `
      <label>Zobrazení <select><option value="book">Kniha jízd</option><option value="detail">Analýza</option></select></label>
      <label>Výška mapy <input type="number" min="1" step="1" placeholder="5"></label>
      <fieldset>
        <legend>Vlastní mapový podklad</legend>
        <label>Typ <select name="type"><option value="">Vypnuto</option><option value="wms">WMS</option><option value="wmts">WMTS / XYZ</option></select></label>
        <label>Název <input name="name"></label>
        <label>URL <input name="url"></label>
        <label>Vrstva WMS <input name="layers"></label>
        <label>Zdroj mapy <input name="attribution"></label>
      </fieldset>
    `;
    const select = this.querySelector("select");
    const height = this.querySelector("input");
    const emit = next => this.dispatchEvent(new CustomEvent("config-changed", {
      detail: {config: next}, bubbles: true, composed: true,
    }));
    select.value = config.mode || "book";
    height.value = Number.isFinite(config.map_card?.card_size) ? config.map_card.card_size : "";
    select.onchange = () => emit({...this.config, mode: select.value});
    const fields = [...this.querySelectorAll("fieldset [name]")];
    const type = fields[0];
    const layers = this.querySelector('[name="layers"]');
    const syncFields = () => {
      for (const field of fields.slice(1)) field.closest("label").hidden =
        !type.value || (field === layers && type.value !== "wms");
    };
    for (const field of fields) {
      field.value = config.map_card?.custom_basemap?.[field.name] || "";
      field.onchange = () => {
        syncFields();
        const custom = Object.fromEntries(fields.map(input => [input.name, input.value.trim()]));
        emit({...this.config, map_card: {...this.config.map_card, custom_basemap: custom}});
      };
    }
    syncFields();
    height.onchange = () => {
      if (!height.checkValidity()) return;
      const map = {...this.config.map_card};
      if (height.value === "") delete map.card_size;
      else map.card_size = height.valueAsNumber;
      const next = {...this.config};
      if (Object.keys(map).length) next.map_card = map;
      else delete next.map_card;
      emit(next);
    };
  }
}

if (!customElements.get("wondershift-view-card")) {
  customElements.define("wondershift-view-card", WonderShiftViewCard);
  customElements.define("wondershift-view-editor", WonderShiftViewEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({type: "wondershift-view-card", name: "WonderShift View",
    description: "Kniha jízd a analýza trasy"});
}
