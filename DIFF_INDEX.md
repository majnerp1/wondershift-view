# Evidence rozdílů — WonderShift View
Historické patche byly ve 0.2.6 vědomě vyňaty z distribuce; zdrojem přesného diffu je historie Git.
- [Dokumentační změna 0.2.6](https://github.com/majnerp1/wondershift-view/commit/550f6bc3921de2dae4c6a43b3d9f7ca6e8b6e798)
- [Historie commitů main](https://github.com/majnerp1/wondershift-view/commits/main/)
- [CHANGELOG.md](CHANGELOG.md)
- Nová revize dokumentace 29.12.2026: AGENTS, ARCHITEKTURA, DIFF_INDEX, REGRESSION_TESTS, TODO; žádná změna manifestu, kódu, dat ani testů. Přesný diff v Git.
Nezavádět množství samostatných patch souborů; odkazovat na přesný commit/porovnání vydání. Nedoložené historické diffy nerekonstruovat.


Dokumentační revize r2: pouze vložené komentáře (2 zdrojové soubory) a dokumentace; **bez změny runtime**. Historické důvody v ARCHITEKTURA.md.


Dokumentační revize r3: 2 zdrojové soubory pouze vložené komentáře, ostatní změny dokumentace.

## Funkční vydání 0.2.7
Výchozí commit: [b989eade](https://github.com/majnerp1/wondershift-view/commit/b989eade07d0a44674bd09f454c9c20b65474952). Jeden ucelený diff v Git; změny:
- `AGENTS.md`
- `ARCHITEKTURA.md`
- `CHANGELOG.md`
- `DIFF_INDEX.md`
- `README.cs.md`
- `README.md`
- `REGRESSION_TESTS.md`
- `TODO.md`
- `custom_components/wondershift_view/__init__.py`
- `custom_components/wondershift_view/archive.py`
- `custom_components/wondershift_view/frontend/extreme-markers.js`
- `custom_components/wondershift_view/frontend/replay-scenes.js`
- `custom_components/wondershift_view/frontend/replay3d.js`
- `custom_components/wondershift_view/frontend/ride-export.js`
- `custom_components/wondershift_view/frontend/route-map.js`
- `custom_components/wondershift_view/frontend/route-point-tooltip.js`
- `custom_components/wondershift_view/frontend/view-settings.js`
- `custom_components/wondershift_view/frontend/wondershift-dashboard.js`
- `custom_components/wondershift_view/frontend/wondershift-view-card.js`
- `custom_components/wondershift_view/manifest.json`
- `custom_components/wondershift_view/map_sources.py`
- `custom_components/wondershift_view/record_links.py`
- `tests/extreme-markers.test.mjs`
- `tests/map-settings.test.mjs`
- `tests/test_fit_links_maps.py`
- `tests/test_note_edit_027.py`

## Funkční vydání 0.2.8
Výchozí commit: [b588d76](https://github.com/majnerp1/wondershift-view/commit/b588d76ba722b91d78ba41b6eec70e1227da1532). Změněné nebo nové soubory (importy 3D, map a dashboard pouze revize cache):
- `AGENTS.md`
- `ARCHITEKTURA.md`
- `CHANGELOG.md`
- `DIFF_INDEX.md`
- `README.cs.md`
- `README.md`
- `REGRESSION_TESTS.md`
- `TODO.md`
- `custom_components/wondershift_view/frontend/analysis-layout.js`
- `custom_components/wondershift_view/frontend/replay-scenes.js`
- `custom_components/wondershift_view/frontend/replay3d.js`
- `custom_components/wondershift_view/frontend/ride-export.js`
- `custom_components/wondershift_view/frontend/route-map.js`
- `custom_components/wondershift_view/frontend/route-point-tooltip.js`
- `custom_components/wondershift_view/frontend/wondershift-dashboard.js`
- `custom_components/wondershift_view/frontend/wondershift-view-card.js`
- `custom_components/wondershift_view/manifest.json`
- `tests/analysis-layout.test.mjs`
- `tests/browser-chart-geometry.mjs`


## Funkční vydání 0.2.9 (prezentace)
- Výchozí main `c2e7292b2e19ea55a680143929b514a9a95f7643` (0.2.8 + modrá ikona README), ověřeno 79 Git blobů; zdrojový ZIP 0.2.8 se lišil pouze dvěma README.
- `wondershift-view-card.js`: layout ovladačů, volitelná změna barvy pouze detailu, zanoření exportů a osy, stabilní DOM hodnot, údaje kurzoru. `analysis-layout.js`: paleta a geometrie popisku. `ride-export.js`: respekt výšky grafu.
- Manifest 0.2.9 a verze URL importů; ostatní JS moduly pouze cache-busting. Žádné backendové funkční změny.
- Testy `analysis-layout.test.mjs`, `map-layer-actions.test.mjs`; README CZ/EN, ARCHITEKTURA, CHANGELOG, TODO, REGRESSION_TESTS, DIFF_INDEX.


## Funkční vydání 0.2.10 (pouze vzhled)
- Základ main `811a7504cfe6dda46c419d11f213cd94071d3de2`, ověřeno 79 Git blobů, ZIP 0.2.9 shodný.
- `wondershift-view-card.js`: omezení šířky mapových ovladačů, dva řádky Replay se stávajícím 3D tlačítkem, jedna oranžová bublina, černý text a pevné X/Y sloupce. `analysis-layout.js`: geometrie pevného popisku, nezávislá na kurzoru. 
- Manifest 0.2.10 a URL importů (ostatní moduly pouze cache-busting). Testy `analysis-layout.test.mjs`, `replay-lifecycle.test.mjs`, `browser-chart-geometry.mjs`; README CZ/EN, ARCHITEKTURA, CHANGELOG, TODO, REGRESSION_TESTS, DIFF_INDEX.

## 0.2.11 — skutečné rozdíly oproti 0.2.10 (main 8a926d0)
- `archive_metadata.py` (nový): načtení, ověření, atomický zápis dvou NAS JSON a jednorázová migrace včetně bezpečného konfliktu.
- `__init__.py`: výhradní zápis vazeb/profilů na NAS, HA map Store oddělený, původní WebSocket kontrakt, admin zámek a nový setup s bezpečným opakováním; `vehicle_profiles.py` pouze oprava docstringu.
- `frontend/wondershift-view-card.js`, `frontend/view-settings.js`: sjednocený řádek podkladu (Kniha jízd/Analýza), společný panel aktivních propojení s počtem, admin editace a CZ/EN.
- `manifest.json`: verze 0.2.11; `frontend/{replay-scenes,replay3d,ride-export,route-map,route-point-tooltip,wondershift-dashboard}.js` pouze verze URL importů/cache-busting.
- Testy: nový `test_archive_metadata.py`; rozšířené `map-layer-actions.test.mjs`, `map-settings.test.mjs`, `browser-chart-geometry.mjs`.
- Dokumentace: README CZ/EN, ARCHITEKTURA, CHANGELOG, TODO, REGRESSION_TESTS, DIFF_INDEX. Žádné změny parseru, SQLite schématu, logiky zdrojů, exportu, 3D ani CAN. Reálný HA/NAS a prohlížeč čekají na kontrolu.

## 0.2.12 — Google 2D oproti 0.2.11
- `frontend/google-tiles.js` nový: session, metadata viewportu, Leaflet lifecycle a atribuce.
- `map_sources.py`: validace nového typu, pevná URL, zákaz výstupu obrazu; `__init__.py` registrace modulu.
- `frontend/view-settings.js`: editor CZ/EN a test; `wondershift-view-card.js`: 2D výběr a export lock; `route-point-tooltip.js`: lifecycle vrstvy; `replay3d.js`: vyloučení typu google2d z nabídky 3D. Ostatní frontendové změny jen verze importů.
- `manifest.json`: 0.2.12. Nové testy `google-tiles.test.mjs`, `test_google_maps.py`; rozšířený `map-settings.test.mjs`. Dokumentace README CZ/EN, CHANGELOG, ARCHITEKTURA, TODO, REGRESSION_TESTS, DIFF_INDEX.
