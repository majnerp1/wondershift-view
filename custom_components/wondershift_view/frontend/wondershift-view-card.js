import { download, exportTrack, exportRideReport, exportRoutePdf } from "./ride-export.js?v=0.1.42";
import { rideColor } from "./route-map.js?v=0.1.42";

/** Kniha jízd, mapy a grafy pro dashboard HA. */
class WonderShiftViewCard extends HTMLElement {
  setConfig(config) {
    this.config = config;
    if (!this.shadowRoot) this.attachShadow({mode: "open"});
    this.seen = false;
    this.shadowRoot.innerHTML = `
      <style>
        .body { padding: 16px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
        .brand { display: flex; align-items: center; gap: 12px; padding: 16px 16px 0; font-size: 20px; }
        .filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .map-controls { display: flex; align-items: end; gap: 8px; }
        .map-controls label { display: grid; min-width: 0; gap: 4px; }
        .map-controls select { max-width: 100%; }
        .map-controls a { flex-shrink: 0; padding-block: 8px; }
        button, select, input { font: inherit; color: var(--primary-text-color); background: var(--card-background-color);
          border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px; }
        button { cursor: pointer; }
        .rides { display: grid; gap: 6px; }
        .rides button { text-align: left; }
        .rides button.edited-ride { background: color-mix(in srgb, #69aef2 17%, var(--card-background-color, white)); }
        .rides button.remainder-ride { background: color-mix(in srgb, #f8a552 21%, var(--card-background-color, white)); }
        fieldset label { display: inline-flex; align-items: center; margin: 4px 10px 4px 0; }
        canvas { width: 100%; height: 150px; display: block; }
      </style><ha-card><div class="brand"><strong>WonderShift View</strong></div><div class="body"></div></ha-card>`;
    this.body = this.shadowRoot.querySelector(".body");
    this.filter = {period: localStorage.getItem("wondershift-view-period") || "all",
      date: this.dateKey(new Date())};
  }

  async renderMap(host, tracks, markers = [], routePoints = [], overview = []) {
    const points = tracks.flatMap(track => track.points).concat(markers.map(marker => marker.geometry.coordinates));
    if (!points.length) {
      host.textContent = "Žádná trasa k zobrazení.";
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
        host.textContent = "Pro zobrazení trasy nainstaluj v HACS Map Card a obnov dashboard.";
        return;
      }
      const id = this.config.selected || "sensor.wondershift_view_vybrana_jizda";
      const state = this._hass.states[id] || {entity_id: id, state: "active"};
      const icons = {
        start: "mdi:play-circle",
        finish: "mdi:flag-checkered",
        min_elevation: "mdi:image-filter-hdr",
        max_elevation: "mdi:image-filter-hdr",
        min_speed_gps: "mdi:speedometer-slow",
        max_speed_gps: "mdi:speedometer",
        min_speed_can: "mdi:speedometer-slow",
        max_speed_can: "mdi:speedometer",
      };
      const extrema = markers.filter(marker => !Object.hasOwn(icons, marker.properties.kind));
      const pointLabels = [];
      const localState = {
        ...state,
        attributes: {...state.attributes, latitude: y, longitude: x,
          map_geojson: {type: "FeatureCollection", features: extrema}},
      };
      const mapStates = {...this._hass.states, [id]: localState};
      const geojsonEntity = (entity, color) => ({
        entity, geojson: {attribute: "map_geojson", hide_marker: true, color},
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
        if (!Object.hasOwn(icons, kind)) continue;
        const entity = `sensor.wondershift_view_map_${kind}`;
        const [longitude, latitude] = marker.geometry.coordinates;
        mapStates[entity] = {...state, entity_id: entity, attributes: {
          latitude, longitude, friendly_name: marker.properties.Název,
        }};
        const minimum = kind.startsWith("min_");
        const maximum = kind.startsWith("max_");
        if (minimum || maximum) pointLabels.push([longitude, latitude,
          [marker.properties.Název, marker.properties.Hodnota].filter(Boolean)]);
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
      const configured = [...(Array.isArray(extraMaps) ? extraMaps : []), customBase];
      for (const layer of configured) {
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
        const exportAllowed = base ? base === osm || base.use_to_export === true : options.use_to_export === true;
        host.exportBase = exportAllowed && base !== osm ? base || (options.tile_layer_url ? {
          ...options.tile_layer_options, url: options.tile_layer_url, attribution: options.tile_layer_attribution,
        } : null) : null;
        host.exportLiveTiles = exportAllowed && (base?.type === "wms" || !options.wms?.length)
          && (Boolean(base) || !options.tile_layers?.length);
        const card = helpers.createCardElement({
          ...options, type: "custom:map-card", focus_entity: id, zoom, entities,
          plugins: [...(options.plugins || []), ...(routePoints.length || pointLabels.length || overview.length ? [{
            name: "WonderShift body trasy",
            url: new URL("./route-point-tooltip.js?v=0.1.42", import.meta.url).href,
            options: {points: routePoints, labels: pointLabels, overview},
          }] : [])],
          ...(base?.type === "wms" ? {vector_style: false} : {}),
          tile_layer_url: base?.type === "wms" ? "" : base?.url ?? options.tile_layer_url,
          wms: base?.type === "wms" ? [{
            name: base.name, url: base.url, visible: true,
            options: {layers: base.layers, version: "1.1.1", format: "image/png", attribution: base.attribution},
          }] : options.wms,
          tile_layer_attribution: base?.attribution ?? options.tile_layer_attribution,
          tile_layers: base ? [] : options.tile_layers,
          tile_layer_options: {referrerPolicy: "strict-origin", ...options.tile_layer_options,
            ...(base?.maxNativeZoom ? {maxNativeZoom: base.maxNativeZoom} : {})},
        });
        card.hass = {...this._hass, states: mapStates};
        mapHost.replaceChildren(card);
      };
      const controls = document.createElement("div");
      controls.className = "map-controls";
      const label = this.element(controls, "label", "Mapový podklad ");
      const select = this.element(label, "select");
      const account = this.element(controls, "a", "Info");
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
      host.textContent = "Map Card se nepodařilo načíst.";
    }
  }

  set hass(hass) {
    this._hass = hass;
    const catalog = this.config.catalog || "sensor.wondershift_view_kniha_jizd";
    const selected = this.config.selected || "sensor.wondershift_view_vybrana_jizda";
    const state = hass.states[this.config.mode === "detail" ? selected : catalog];
    if (this.seen && this.state === state) return;
    this.state = state;
    this.seen = true;
    this.render();
  }

  dateKey(date) {
    const pad = value => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  element(parent, tag, content) {
    const node = document.createElement(tag);
    if (content != null) node.textContent = content;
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
        status.textContent = "Archiv se nepodařilo obnovit.";
      } finally { refresh.disabled = false; }
    };
    if (this._hass.user?.is_admin) {
      const area=this.element(this.body,"div");
      const button=this.element(area,"button","Neukončené jízdy / Live zálohy");
      const details=this.element(area,"div");
      const load=async(action="list",ride="")=>{
        button.disabled=true;
        try {
          const rows=await this._hass.callWS({type:"wondershift_view/live_recovery",action,ride});
          details.replaceChildren();
          if(!rows.length)this.element(details,"span","Žádné neukončené jízdy.");
          for(const row of rows){
            const entry=this.element(details,"div",row.id+" · "+row.parts+" částí · "+(row.bytes/1048576).toFixed(2)+" MB");
            const op=this.element(entry,"button",row.recovered?"Odstranit použité Live části":"Obnovit jízdu");
            op.onclick=()=>{
              const msg=row.recovered?"Odstranit ověřené Live části této obnovené jízdy?":"Obnovit pouze již zazálohované úseky? Potvrď, že jízda neprobíhá.";
              if(window.confirm(msg))load(row.recovered?"cleanup":"recover",row.id);
            };
          }
        } catch(e){details.textContent=e.message||"Live zálohu nelze načíst.";}
        finally{button.disabled=false;}
      };
      button.onclick=()=>load();
    }
    const archive = this.state?.attributes.rides || [];
    const categories = [...new Set(archive.flatMap(ride => ride.categories || [""]))];
    const categoryKey = "wondershift-view-category";
    let selectedCategory = "";
    if (categories.some(Boolean)) {
      const category = this.element(filters, "select");
      category.setAttribute("aria-label", "Kategorie tras");
      this.element(category, "option", "Všechny kategorie").value = "";
      categories.sort((a, b) => a.localeCompare(b, "cs"));
      for (const name of categories) {
        this.element(category, "option", name || "Bez kategorie").value = `folder:${name}`;
      }
      const preferred = localStorage.getItem(categoryKey) || "";
      category.value = [...category.options].some(option => option.value === preferred) ? preferred : "";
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
      ["speed", "Max. rychlost (km/h)", "number", ride => ride.max_speed_can_kmh ?? ride.max_speed_gps_kmh],
    ];
    const rides = archive.filter(ride =>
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
    this.periodChart(rides);
    const sum = key => rides.some(ride => ride[key] != null)
      ? rides.reduce((total, ride) => total + (ride[key] ?? 0), 0) : null;
    this.element(this.body, "strong", `${rides.length} jízd · ${this.display(sum("distance_km"), "km")} · ${this.duration(sum("duration_s"))}`);
    const map = this.element(this.body, "div");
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
      printStatus.textContent = "Připravuji mapu…";
      try {
        const pdf = await exportRoutePdf(map.exportBase, tracks, [],
          [`${count} zobrazených jízd`, this.display(distance, "km")], Number(printDetail.value), true);
        download(pdf, `${this.dateKey(new Date())}_kniha-jizd_mapa-a4.pdf`);
        printStatus.textContent = "";
      } catch (error) {
        console.warn("WonderShift View: export přehledu", error);
        printStatus.textContent = "Mapu se nepodařilo vytvořit.";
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
        map.textContent = "Na mapě nejsou vybrané žádné jízdy.";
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
        .catch(() => { if (current()) map.textContent = "Trasy se nepodařilo načíst."; });
    };
    if (rides.length) map.textContent = "Načítám trasy…";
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
      const button = this.element(row, "button", `${ride.recovered ? "Rekonstruovaná · " : ""}${ride.name ? ride.name + " · Upravená · " : ""}${label} · ${this.display(ride.distance_km, "km")} · ${this.duration(ride.duration_s)}${this.rideIdentity(ride) ? " · " + this.rideIdentity(ride) : ""}`);
      const dot = document.createElement("span");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = `display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;background:${rideColor(ride.id)}`;
      button.prepend(dot);
      if (ride.edit_id) button.classList.add(ride.is_remainder ? "remainder-ride" : "edited-ride");
      button.onclick = async () => {
        list.inert = true;
        status.hidden = false;
        status.textContent = "Načítám jízdu z archivu…";
        try {
          await this._hass.callService("wondershift_view", "select_ride", {ride_id: ride.id});
          status.textContent = "";
          status.hidden = true;
          this.navigate(this.viewPath("detail_path", "analyza"));
        } catch {
          status.textContent = "Jízdu se nepodařilo načíst.";
        } finally { list.inert = false; }
      };
    }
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
    this.element(editor, "summary", split ? "Rozdělit jízdu" : "Upravit jízdy");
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
        status.textContent = segment.options.length ? "" : "Zdroj nemá použitelnou trasu.";
      } catch (error) {
        status.textContent = error.message || "Trasou nelze načíst.";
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
          status.textContent = "Zadej platný začátek a konec úseku.";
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
        if (!input.length || (!sourceOnly && split && !start.checkValidity())) throw new Error("Vyber platný úsek.");
        const data = await this.editRequest("preview", {parts: input});
        const tracks = data.map_geojson.features.filter(item => item.properties.kind === "track")
          .map(item => ({points: item.geometry.coordinates, color: "#0277bd"}));
        status.textContent = `${split && !sourceOnly ? "První část · " : ""}${this.display(data.summary.distance_km, "km")}`;
        await this.renderMap(preview, tracks, [], data.route_points || []);
      } catch (error) {
        status.textContent = error.message || "Náhled nelze vytvořit.";
      }
    };
    previewButton.onclick = () => showPreview(false);
    sourcePreview.onclick = () => showPreview(true);
    const save = this.element(actions, "button", split ? "Rozdělit a uložit" : "Uložit jako upravenou jízdu");
    save.onclick = async () => {
      if (!chosen().length || !name.value.trim() || (split && !start.checkValidity())) {
        status.textContent = "Zadej název a vyber platný úsek.";
        return;
      }
      save.disabled = true;
      try {
        await this.editRequest(split ? "split" : "save", {name: name.value, parts: chosen()});
        if (split) this.navigate(this.viewPath("book_path", "jizdy"));
        else editor.open = false;
        status.textContent = "Úprava byla uložena.";
      } catch (error) {
        status.textContent = error.message || "Úpravu nelze uložit.";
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
    this.element(this.body, "strong", summary.start_at ? new Date(summary.start_at).toLocaleString("cs-CZ") : this.state.state);
    this.element(this.body, "div", `${this.display(summary.distance_km, "km")} (${summary.distance_source || "—"}) · ${this.duration(summary.duration_s)}`);
    this.element(this.body, "div", `GPS ${this.display(summary.distance_gps_km, "km")} · Odometr ${this.display(summary.odo_start_km, "km")} → ${this.display(summary.odo_end_km, "km")}`);
    const identity = this.rideIdentity(summary);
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
          if (!window.confirm("Vrátit tuto úpravu a znovu zobrazit původní jízdy?")) return;
          undo.disabled = true;
          try {
            await this.editRequest("undo", {edit_id: attributes.edit_id});
            this.navigate(this.viewPath("book_path", "jizdy"));
          } catch (error) {
            status.textContent = error.message || "Úpravu nelze vrátit.";
            undo.disabled = false;
          }
        };
      }
    }
    const features = attributes.map_geojson?.features || [];
    const tracks = features.filter(item => item.properties.kind === "track")
      .map(item => ({points: item.geometry.coordinates, color: "#0277bd"}));
    const markers = features.filter(item => item.properties.kind !== "track");
    const charts = this.state.attributes.charts || {};
    const graphOptions = [["can", "Rychlost CAN", "km/h"], ["gps", "Rychlost GPS", "km/h"],
      ["rpm", "Otáčky", "ot/min"], ["elevation", "Nadmořská výška", "m"]];
    const choice = (parent, key, label, defaultValue, update) => {
      const row = this.element(parent, "label");
      const input = this.element(row, "input");
      input.type = "checkbox";
      const storageKey = `wondershift-analysis-${key}`;
      input.checked = (sessionStorage.getItem(storageKey) ?? String(defaultValue)) === "true";
      row.append(label);
      input.onchange = () => {
        sessionStorage.setItem(storageKey, String(input.checked));
        update();
      };
      return input;
    };
    const mapControls = this.element(this.body, "fieldset");
    this.element(mapControls, "legend", "Značky na mapě");
    const map = this.element(this.body, "div");
    map.addEventListener("wondershift-map-ready", event => { map.exportMap = event.detail; });
    const selectedMarkers = new Map();
    const visibleMarkers = () => markers.filter(item => selectedMarkers.get(item.properties.kind)?.checked);
    const samples = this.state.attributes.route_points || [];
    const drawMap = () => this.renderMap(map, tracks, visibleMarkers(), samples);
    for (const {properties} of markers) {
      const kind = properties.kind;
      if (!selectedMarkers.has(kind)) {
        selectedMarkers.set(kind, choice(mapControls, `map-${kind}`, properties.Název || kind,
          ["start", "finish"].includes(kind), drawMap));
      }
    }
    mapControls.hidden = selectedMarkers.size === 0;
    drawMap();
    if (tracks.length) {
      const exports = this.element(this.body, "div");
      exports.className = "filters";
      const title = String(this.state.state).split("/").at(-1);
      const status = this.element(this.body, "div");
      status.setAttribute("role", "status");
      const includeCharts = this.element(this.element(exports, "label"), "input");
      includeCharts.type = "checkbox";
      includeCharts.parentElement.append(" Přidat zobrazené grafy");
      const detailLevel = this.printDetailSelect(exports);
      for (const format of ["gpx", "geojson", "jpg", "pdf", "map-pdf"]) {
        const button = this.element(exports, "button", format === "map-pdf" ? "Mapa A4 · PDF" : `Stáhnout ${format.toUpperCase()}`);
        button.onclick = async () => {
          button.disabled = true;
          const mapOnly = format === "map-pdf";
          const report = format === "jpg" || format === "pdf" || mapOnly;
          status.textContent = report ? "Připravuji grafický export…" : "";
          try {
            const lines = [
              `Start: ${summary.start_at ? new Date(summary.start_at).toLocaleString("cs-CZ") : "—"}`,
              `Doba: ${this.duration(summary.duration_s)}`,
              `Délka: ${this.display(summary.distance_km, "km")}`,
            ];
            const blob = mapOnly
              ? await exportRoutePdf(map.exportBase, tracks, visibleMarkers(), lines, Number(detailLevel.value))
              : report ? await exportRideReport(format, map.exportMap, tracks, visibleMarkers(), lines,
                includeCharts.checked ? graphPanel.querySelectorAll(":scope > svg") : [], Boolean(map.exportLiveTiles))
                : exportTrack(format, tracks, samples, title);
            const startedAt = summary.start_at ? new Date(summary.start_at) : null;
            const prefix = startedAt && Number.isFinite(startedAt.getTime())
              ? `${this.dateKey(startedAt)}_` : "";
            const name = report ? `${prefix}${mapOnly ? "zaznam-trasy_mapa-a4" : "zaznam-trasy"}` : title.replace(/[^\w.-]/g, "_");
            download(blob, `${name}.${mapOnly ? "pdf" : format}`);
            status.textContent = "";
          } catch (error) {
            console.warn("WonderShift View: export", error);
            status.textContent = "Soubor se nepodařilo vytvořit.";
          } finally {
            button.disabled = false;
          }
        };
      }
    }
    const graphControls = this.element(this.body, "fieldset");
    this.element(graphControls, "legend", "Grafy");
    const graphPanel = this.element(this.body, "div");
    const selectedGraphs = new Map();
    const drawGraphs = () => this.drawGraphs(graphPanel, charts, summary,
      graphOptions.filter(([key]) => selectedGraphs.get(key)?.checked));
    for (const [key, label] of graphOptions) {
      if (charts[key]?.length) selectedGraphs.set(key, choice(graphControls, `graph-${key}`, label, true, drawGraphs));
    }
    graphControls.hidden = selectedGraphs.size === 0;
    drawGraphs();
  }

  drawGraphs(panel, charts, summary, options) {
    panel.replaceChildren();
    for (const [key, label, unit] of options) {
      if (key === "elevation") {
        this.elevationChart(panel, charts.elevation, summary.distance_gps_km);
        continue;
      }
      const series = charts[key];
      if (!series?.length) continue;
      const max = series.reduce((peak, point) => Math.max(peak, point[1]), 0);
      this.element(panel, "strong", `${label} · max. ${this.display(unit === "km/h" ? Math.round(max) : max, unit)}`);
      const duration = Math.max(1, summary.duration_s || 0, series.at(-1)[0]);
      this.lineChart(panel, [series], label, "min", unit, duration, 0, Math.max(1, max), 60);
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
    this.element(panel, "strong", `${label} · ${this.display(low, "m")} až ${this.display(high, "m")}`);
    const padding = low === high ? 1 : 0;
    this.lineChart(panel, segments, label, "km", "m", Math.max(0.001, distanceKm || 0, end),
      low - padding, high + padding);
  }

  lineChart(panel, segments, label, xUnit, yUnit, end, low, high, xDivisor = 1) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `${label} (${yUnit}), vodorovná osa ${xUnit}`);
    svg.style.cssText = "display:block;width:100%;height:190px;margin-bottom:12px";
    panel.append(svg);
    const plot = document.createElementNS(svg.namespaceURI, "svg");
    plot.setAttribute("x", "64");
    plot.setAttribute("y", "12");
    plot.style.width = "calc(100% - 82px)";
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
    const format = new Intl.NumberFormat("cs", {maximumFractionDigits: 2});
    for (let tick = 0; tick <= 4; tick++) {
      const fraction = tick / 4;
      const y = 140 * fraction;
      node(plot, "line", {x1: 0, x2: 1000, y1: y, y2: y,
        stroke: "var(--divider-color, #c4c9cc)", "vector-effect": "non-scaling-stroke"});
      node(svg, "text", {x: 59, y: y + 16, "text-anchor": "end", fill: "currentColor", "font-size": 11},
        `${format.format(yUnit === "km/h" ? Math.round(high - fraction * (high - low)) : high - fraction * (high - low))} ${yUnit}`);
    }
    node(plot, "path", {d: "M0 0V140H1000", fill: "none", stroke: "currentColor",
      "vector-effect": "non-scaling-stroke"});
    for (const [x, anchor, value] of [[64, "start", 0], ["50%", "middle", end / 2], ["100%", "end", end]]) {
      node(svg, "text", {x, y: 173, dx: anchor === "end" ? -18 : anchor === "middle" ? 23 : 0,
        "text-anchor": anchor, fill: "currentColor", "font-size": 11},
      `${format.format(value / xDivisor)} ${xUnit}`);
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
  }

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
