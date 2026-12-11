/** Kniha jízd a grafy pro dashboard HA. Trasu vykresluje komunitní Map Card. */
class WonderShiftViewCard extends HTMLElement {
  setConfig(config) {
    this.config = config;
    if (!this.shadowRoot) this.attachShadow({mode: "open"});
    this.seen = false;
    this.shadowRoot.innerHTML = `
      <style>
        .body { padding: 16px; display: grid; gap: 12px; }
        .brand { display: flex; align-items: center; gap: 12px; padding: 16px 16px 0; font-size: 20px; }
        .brand-logo { width: 44px; height: 44px; border-radius: 10px; background: url("/local/wondershift-view/wondershift-logo.png") right center / 200% 100% no-repeat; }
        .filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        button, select, input { font: inherit; color: var(--primary-text-color); background: var(--card-background-color);
          border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px; }
        button { cursor: pointer; }
        .rides { display: grid; gap: 6px; max-height: 55vh; overflow: auto; }
        .rides button { text-align: left; }
        canvas { width: 100%; height: 150px; display: block; }
      </style><ha-card><div class="brand"><span class="brand-logo" aria-hidden="true"></span><strong>WonderShift View</strong></div><div class="body"></div></ha-card>`;
    this.body = this.shadowRoot.querySelector(".body");
    this.filter = JSON.parse(sessionStorage.getItem("wondershift-period") || "null")
      || {period: "all", date: this.dateKey(new Date())};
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

  navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));
  }

  display(value, unit) {
    return value == null ? "—" : `${new Intl.NumberFormat("cs", {maximumFractionDigits: 1}).format(value)} ${unit}`;
  }

  duration(value) {
    return value == null ? "—" : `${Math.floor(value / 3600)} h ${Math.floor(value / 60) % 60} min`;
  }

  render() {
    const scroll = this.body.querySelector(".rides")?.scrollTop ?? Number(sessionStorage.getItem("wondershift-scroll") || 0);
    this.body.replaceChildren();
    if (this.config.mode === "detail") this.detail();
    else this.catalog(scroll);
  }

  catalog(scroll) {
    const filters = this.element(this.body, "div");
    filters.className = "filters";
    const select = this.element(filters, "select");
    select.setAttribute("aria-label", "Období");
    for (const [value, label] of Object.entries({all: "Celkem", year: "Rok", month: "Měsíc", week: "Týden", day: "Den"})) {
      this.element(select, "option", label).value = value;
    }
    select.value = this.filter.period;
    const date = this.element(filters, "input");
    date.type = "date";
    date.value = this.filter.date;
    date.disabled = select.value === "all";
    date.setAttribute("aria-label", "Datum v období");
    const update = () => {
      this.filter = {period: select.value, date: date.value || this.dateKey(new Date())};
      sessionStorage.setItem("wondershift-period", JSON.stringify(this.filter));
      sessionStorage.removeItem("wondershift-scroll");
      this.body.querySelector(".rides").scrollTop = 0;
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
    const rides = (this.state?.attributes.rides || []).filter(ride => this.matches(ride.start_at));
    this.periodChart(rides);
    const sum = key => rides.some(ride => ride[key] != null)
      ? rides.reduce((total, ride) => total + (ride[key] ?? 0), 0) : null;
    this.element(this.body, "strong", `${rides.length} jízd · ${this.display(sum("distance_km"), "km")} · ${this.duration(sum("duration_s"))}`);
    const list = this.element(this.body, "div");
    list.className = "rides";
    if (!rides.length) this.element(list, "span", "Žádné jízdy v tomto období.");
    for (const ride of rides) {
      const label = ride.start_at ? new Date(ride.start_at).toLocaleString("cs-CZ") : ride.id;
      this.element(list, "button", `${label} · ${this.display(ride.distance_km, "km")} · ${this.duration(ride.duration_s)}`).onclick = async () => {
        sessionStorage.setItem("wondershift-scroll", String(list.scrollTop));
        list.inert = true;
        status.hidden = false;
        status.textContent = "Načítám jízdu ze Synology…";
        try {
          await this._hass.callService("wondershift_view", "select_ride", {ride_id: ride.id});
          this.navigate(this.config.detail_path || "/wondershift-view/analyza");
        } catch {
          status.textContent = "Jízdu se nepodařilo načíst.";
        } finally { list.inert = false; }
      };
    }
    list.scrollTop = scroll;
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
    chart.style.cssText = "display:flex;gap:2px;margin:8px 0 12px;overflow-x:auto";
    const max = Math.max(1, ...Array.from(bins.values(), bin => bin.km));
    for (const bin of bins.values()) {
      const column = this.element(chart, "div");
      column.style.cssText = "flex:1;min-width:14px;text-align:center;font-size:10px";
      column.title = bin.date + " · " + this.display(bin.km, "km") +
        (bin.unknown ? " · část jízd bez údaje o vzdálenosti" : "");
      const track = this.element(column, "div");
      track.style.cssText = "height:72px;display:flex;align-items:flex-end;border-bottom:1px solid var(--divider-color)";
      const bar = this.element(track, "div");
      bar.style.cssText = "width:100%;border-radius:2px 2px 0 0;background:var(--primary-color,#1596bc)";
      bar.style.height = (bin.km / max * 100) + "%";
      this.element(column, "span", bin.label);
    }
  }

  matches(start) {
    const {period, date} = this.filter;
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

  detail() {
    this.element(this.body, "button", "Zpět do knihy jízd").onclick =
      () => this.navigate(this.config.book_path || "/wondershift-view/jizdy");
    const summary = this.state?.attributes.summary;
    if (!summary) {
      this.element(this.body, "div", "Vyber jízdu v knize jízd.");
      return;
    }
    this.element(this.body, "strong", summary.start_at ? new Date(summary.start_at).toLocaleString("cs-CZ") : this.state.state);
    this.element(this.body, "div", `${this.display(summary.distance_km, "km")} (${summary.distance_source || "—"}) · ${this.duration(summary.duration_s)}`);
    this.element(this.body, "div", `GPS ${this.display(summary.distance_gps_km, "km")} · Odometr ${this.display(summary.odo_start_km, "km")} → ${this.display(summary.odo_end_km, "km")}`);
    const charts = this.state.attributes.charts || {};
    for (const [key, label, unit] of [["can", "Rychlost CAN", "km/h"], ["gps", "Rychlost GPS", "km/h"], ["rpm", "Otáčky", "ot/min"]]) {
      const series = charts[key];
      if (!series?.length) continue;
      const max = series.reduce((peak, point) => Math.max(peak, point[1]), 0);
      this.element(this.body, "strong", `${label} · max. ${this.display(max, unit)}`);
      const canvas = this.element(this.body, "canvas");
      canvas.setAttribute("aria-label", `Graf · ${label}`);
      canvas.width = 800;
      canvas.height = 150;
      const ctx = canvas.getContext("2d");
      const css = getComputedStyle(this);
      ctx.strokeStyle = css.getPropertyValue("--primary-color").trim() || "#1596bc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const duration = Math.max(1, summary.duration_s || series.at(-1)[0]);
      series.forEach(([seconds, value], index) => {
        const x = 6 + seconds / duration * 788;
        const y = 138 - value / Math.max(1, max) * 126;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        if (series.length === 1) ctx.lineTo(x + 2, y);
      });
      ctx.stroke();
      ctx.fillStyle = css.getPropertyValue("--primary-text-color").trim() || "#333";
      ctx.font = "11px sans-serif";
      ctx.fillText("0 min", 6, 149);
      ctx.textAlign = "right";
      ctx.fillText(`${Math.round(duration / 60)} min`, 794, 149);
    }
  }

  getCardSize() { return 5; }
}

customElements.define("wondershift-view-card", WonderShiftViewCard);
