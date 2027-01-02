<p align="center">
  <img src="custom_components/wondershift_view/brand/icon.png" alt="WonderShift" width="200">
</p>

# WonderShift View

**Ride journal, telemetry analysis and 3D replay for Home Assistant.**

[Česky](README.cs.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/majnerp1/wondershift-view/releases) · [Issues](https://github.com/majnerp1/wondershift-view/issues)

WonderShift View turns your own ride archive into an interactive journal. Originally developed for motorcycle rides recorded by WonderShift, it also works independently with GPX, GeoJSON and FIT activity files, including cycling and walking. No WonderShift hardware, Garmin account or cloud upload is required for archive analysis.

## What you can do

| Ride journal | Detailed analysis | 3D Replay |
| --- | --- | --- |
| Browse and filter your archive by date, category, vehicle, distance or duration. See statistics and multiple tracks on a map. | Inspect a route, speed, elevation, RPM, lean angle, temperatures, heart rate and other available signals. Compare charts and map markers along the timeline. | Follow the rider or fly over the route; adjust the camera, playback speed, markers and Mini telemetry overlays. |

- Link overlapping recordings (for example, motorcycle telemetry and a Garmin FIT activity) and choose position, elevation and speed sources.
- Split or combine ride sections, add short point notes, and use explicitly marked manual FIT laps as reminders. Original tracks remain intact.
- Replay in real time, at accelerated speeds or in a chosen target duration; distance-based playback skips stationary intervals.
- Configure map layers, motorcycle profiles and saved display preferences. Czech and English user interface.
- Export your own data, printable reports and permitted map-based video.

The available values depend on the contents of the recording. View does not invent missing measurements.

## How it fits together

```mermaid
flowchart LR
  B["WonderShift Bridge<br/>CAN telemetry"] --> C["WonderShift Control<br/>Android"]
  C --> A["Your archive<br/>NAS / local storage"]
  F["GPX / GeoJSON / FIT<br/>other recorders"] --> A
  A --> V["WonderShift View<br/>Home Assistant"]
  V --> J["Journal · Analysis · Replay · Export"]
  B -. optional MQTT .-> H["HA live entities"]
  C -. optional MQTT .-> H
  H --> V
```

Bridge and Control are optional for the standalone archive workflow. Live dashboards use their MQTT Discovery entities when available; View is not a CAN controller or recorder.

## Supported archive files

| Format | Typical contents |
| --- | --- |
| GPX / GPX.GZ | Route, timestamps and elevation if recorded; extensions where supported |
| GeoJSON / GeoJSON.GZ | Route, timestamps and recorded telemetry from Control or compatible files |
| FIT / FIT.GZ | Timed activity records and numeric sport parameters, such as heart rate, when recorded |

Untimed tracks can be displayed but cannot be replayed against a timeline. Raw CAN logs, unrestricted arbitrary JSON and Garmin wellness archives are not guaranteed compatible. Export Garmin activities to FIT and place them in the archive; View does not sign in to Garmin Connect.

## Installation

1. Install Home Assistant and make your existing ride archive accessible to it (e.g. mount a NAS share as Media storage at `/media/WonderShift`).
2. In HACS, add [this GitHub repository](https://github.com/majnerp1/wondershift-view) as a custom repository, category **Integration**, and install WonderShift View. Alternatively copy the complete `custom_components/wondershift_view/` folder into HA's `config/custom_components/` directory.
3. Restart Home Assistant. Under **Settings → Devices & services → Add integration**, select **WonderShift View**, then enter the absolute archive path as seen by HA.
4. For interactive 2D maps, install [Map Card](https://github.com/nathan-gs/ha-map-card) via HACS and refresh the browser.
5. Add a WonderShift View card or use the supplied [dashboard.yaml](dashboard.yaml). For the example dashboard use URL path `wondershift-view` or adjust the navigation paths.

The integration includes its frontend, and HA installs its declared FIT decoder dependency. 3D Replay requires an internet connection to the selected map service and working WebGL on your device.

### Minimal two-view dashboard

```yaml
title: WonderShift View
views:
  - title: Ride journal
    path: rides
    cards:
      - type: custom:wondershift-view-card
        mode: book
        detail_path: /wondershift-view/analysis
  - title: Analysis
    path: analysis
    subview: true
    cards:
      - type: custom:wondershift-view-card
        mode: detail
        book_path: /wondershift-view/rides
```

For live entities see [dashboard-auto.yaml](dashboard-auto.yaml), [dashboard-hybrid.yaml](dashboard-hybrid.yaml) and [dashboard-sections.yaml](dashboard-sections.yaml). They are optional. The Czech [advanced guide](docs/advanced.cs.md) covers custom map YAML, printing, archive editing and recovery.

## Your data stays yours

For example:

```text
/media/WonderShift/
  Moto/2026/ride.geojson.gz
  Moto/2026/activity.fit
  Cycling/2026/ride.gpx
  Walking/2026/walk.fit
```

The index is rebuilt from the archive and stored in HA as `wondershift_rides.sqlite`. Original records are unchanged. The archive root holds four separate metadata files: `wondershift-edits.json` (virtual edits), `wondershift-notes.json` (notes), `wondershift-links.json` (linked recordings, offsets and source choices), and `wondershift-vehicles.json` (profiles, assignment history and manual assignments). Empty metadata files are created on the first write. Map definitions and integration configuration remain in HA, local display preferences in the browser.

On upgrading to 0.2.11, legacy links and motorcycle profiles migrate automatically: atomic NAS write and read-back verification before removing legacy data from active HA settings. If archive data already exists it takes precedence; conflicting legacy data is retained in the inactive HA store `wondershift_view.metadata_migration_backup`. If metadata cannot be read or migrated, setup retries rather than treating it as empty. Back up the entire archive and HA configuration before upgrading; provide write access for migration and edits. Use only one writing HA instance per archive. To downgrade, restore the pre-upgrade HA backup and archive backup together; an older View does not read the new metadata files.

The interface supports Czech and English (English fallback for other HA languages). New languages require additional frontend translations and HA integration translation files; the entire interface is not yet a general translation catalogue.

To permanently delete a ride, manage its source files outside View and refresh the archive. Keep associated files and linked recordings in mind. Moving originals can break references in virtual edits. The optional explicit Live recovery can produce new reconstructed files and offers a separately confirmed cleanup; normal browsing does not modify original tracks.

## Analysis charts

In Analysis, choose blue, red or green for the route above the map. The browser remembers the choice, also used in graphical map exports. Changing color redraws the map while retaining the replay time. Route colors sit next to the basemap label and wrap on narrow panels. Playback time sits above the slider, with 3D Replay beside the mode selector. Playback values below the map have stable cells in one pale orange panel with black text. Open **Export** to access download options.

In **Select chart parameters**, choose **X axis → Time / Distance** below the parameter list. The browser remembers the shared choice. The chart follows the existing ride distance source (CAN odometer/ODO, otherwise GPS). GPS uses the existing cumulative Replay distance along segments (small movement filter), so it may differ slightly from archive distance. FIT distance remains a separate parameter and does not change source priority. Without measurable distance, time remains available. Click a chart to seek; the orange cursor follows playback and shows X and Y in two fixed columns above the plot (a dash when no sample is available); only the vertical line moves. Several times can share the same distance at a stop (seeking selects its end, except start/finish). Source data and 3D Replay Mini charts remain unchanged. An untimed elevation profile retains its distance axis.

## Maps, Replay and export

Use OpenStreetMap or configure XYZ, WMTS and WMS sources (with attribution). 3D uses MapLibre with terrain or optional Google Maps 3D using your own restricted API key. Map services have their own licensing and usage limits; their content is requested from their servers.

| Export | Includes |
| --- | --- |
| GPX and GeoJSON | Own route data and supported properties |
| JPG, PDF and A4 map | Route, permitted background, markers and applicable chart options |
| MP4 / WebM | 3D replay on allowed sources, selected range, view and Mini overlays; silent video, browser-dependent codec |
| Earth Studio KML | Own route segments, start/end, selected geolocated markers and notes; time information in descriptions |

**Google 2D (since 0.2.12):** add a Google 2D source in Map sources, choose roadmap, terrain or satellite, and enter a restricted key with Map Tiles API enabled. The existing Google 3D key may be reused if both Maps JavaScript API and Map Tiles API are enabled and its website restrictions permit the dashboard. Test source checks a session and viewport attribution. Tokens renew automatically in memory; no YAML entry is required. Google 2D is for the ride list and Analysis only; 3D Replay remains unchanged. Attribution is based on the visible viewport; imagery cannot be exported. Satellite availability depends on the billing account (new or modified EEA projects can return HTTP 403). Policies: https://developers.google.com/maps/documentation/tile/policies.

**Google 3D imagery export is disabled.** Custom sources default to export disabled. Enable only when your licence permits it; attribution and technical limits (CORS, missing tiles/logo) still apply. On permitted video sources View waits for the current viewport, not a bulk offline tile cache.

The KML is an overlay for [Google Earth Studio](https://earth.google.com/studio/), not a native Earth Studio project. Import it manually and create your camera animation there, following Google's own terms. It contains no Google imagery, API keys, rendered Mini, charts, full telemetry series or View camera animation. See the [KML overlay guide](https://earth.google.com/studio/docs/advanced-features/overlays-and-kmls/).

Downloads normally use the browser. Where supported, sharing and Save as are available. An administrator may also use the optional temporary download through their own HA instance.

## Status and support

This is an independent DIY project, not an official BMW, Garmin or Google product. It is developed and tested in everyday use; browser, WebGL, FIT device and map-provider compatibility may vary. Do not rely on the results for safety-critical decisions. See [usage notice](UPOZORNENI.md).

For a useful bug report, include the View version, HA version, device/browser, steps to reproduce and anonymized sample data if needed. Do not publish API keys, VINs, coordinates that reveal private locations or personal health records.

See [CHANGELOG.md](CHANGELOG.md) for all historical changes. Update via the installation channel, restart HA and refresh your browser.

### Notes and map sources (0.2.7)
Manual LAPs are listed chronologically with time, segment/point and the linked note. Admins can edit the note in place or remove it without changing the original ride or LAP. Ambiguous historic notes remain separate. The optional native tile zoom (1–30) and configuration examples are in Map sources; the examples do not install sources or grant export permission.
