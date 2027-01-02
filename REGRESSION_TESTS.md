# Regresní testy View
## Referenční výsledky 0.2.6
Dle CHANGELOG 12/12 JS suites prošlo, 26/28 Python testů prošlo, dva FIT testy blokovala chybějící závislost fitdecode. Reálný HA/Android nebyl ověřen. Tato nová dokumentační revize sama nemění funkční soubory ani testy; testy znovu nespouštěny.
## Praktická akceptace
- archiv GPX/GeoJSON/FIT gzip; index znovu vytvořit, zachovat originál; poznámky/LAP, dělení, spojení, časově svázané záznamy, nejednoznačný bod odmítnut.
- 2D a 3D replay běží při běžné aktualizaci HA/profile; skutečná změna jízdy ukončí replay; návrat do analýzy bez ztráty nastavení. Ověřit Android WebView i prohlížeč.
- Export z povolených MapLibre podkladů, pomalé mapy: pauza/resume nebo srozumitelné ukončení; správný MIME, přípona, dočasné stahování a oprávnění. Google obraz neexportovat, KML pouze vlastní data.
- Regrese Live recovery: správce, explicitní volba, úklid až po ověření; žádné nechtěné mazání originálních jízd.
- Reálný FIT z Garmin Venu 2 s ručním LAP; auto LAP se neoznačuje; ověř tep a spojení jízdy.
Výsledek zaznamenej s verzí HA, View, prohlížečem a skutečnými daty; testy neměnit jen proto, aby prošly.

## 0.2.7
12/12 JS sad prošlo. Python 27/29 prošlo; dvě stávající FIT zkoušky nelze spustit bez fitdecode. Nová syntetická regrese: LAP na opakované poloze, propojený zdroj, editace/smazání, odmítnutí cizí poznámky a duplikátu, originál byte-identický. JS: filtry značek, nejednoznačnost, GPX/GeoJSON, vlastní mapy vs Google. Reálný HA/Android, mapa s logem ve videu a skutečné FIT zůstávají k praktické akceptaci.

## 0.2.8
12/12 JS sad prošlo (nově číselná geometrie SVG při 280–1000 px; vratná ODO/GPS osa podle summary.distance_source, zastávka, chybějící/vadná osa ODO, bez přepnutí zdroje; původní 3D sady beze změny). Python 27/29 prošlo, 2 stávající FIT testy blokuje chybějící fitdecode. Připraven test skutečného Chromium: node tests/browser-chart-geometry.mjs (playwright + CHROMIUM nebo /usr/bin/chromium); v tomto prostředí chybí binární Chromium, test se nepodařilo spustit. Reálné HA Android, otočení, kurzor, výběr a PDF/JPG čekají na akceptaci.


## 0.2.9
12/12 JS sad prošlo. Doplněna syntetická regrese 2D replay: stejný DOM hodnot při změně hodnoty, zdroje CAN/GPS a chybějícím vzorku, X/Y na časové i vzdálenostní ose, bez oříznutí popisku po resize, barvy a přístupné ovladače mapy. 27/29 Python prošlo, 2 FIT testy blokuje chybějící fitdecode; Chromium znovu nelze spustit (chybí binární prohlížeč). Skutečná mobilní geometrie, Leaflet a obrazový export nebyly prověřeny v HA. Backend a 3D logika beze změny.


## 0.2.10
12/12 JS sad prošlo. Doplněna kontrola neměnné geometrie obou X/Y sloupců včetně chybějícího vzorku, umístění času nad sliderem a 3D vedle režimu, zachování callbacku a životního cyklu Replay. 27/29 Python prošlo; 2 FIT testy blokuje chybějící fitdecode. Chromium test rozšířen o mobilní šířky 280–680 px a skutečné CSS s dlouhým názvem podkladu, nelze jej spustit (binární Chromium chybí). HA Android a zobrazovaný export vyžadují praktické ověření.

## 0.2.11
- Python: 31/33 úspěšně; 2 existující FIT testy blokuje nedostupná závislost fitdecode. Nové 4 migrační testy prošly (restart, přenos, obnovení indexu, konflikt, opakování, selhání zápisu/úklidu, poškozený soubor a prázdný archiv).
- JS: 12/12 sad, včetně společné geometrie ovladačů v DOM double, původní barvy Knihy jízd, sjednocení panelu, nulového počtu a read-only EN. Skutečný Chromium test je připraven i pro Knihu jízd, zde neproveden: chybí binární executable chromium.
- Reálná migrace na HA/NAS a telefon v obou orientacích dosud neověřeny; před aktualizací zálohuj NAS i HA. Žádné skutečné VIN/MAC nebo záznamy v nových testech.

## 0.2.12
- 13/13 JS sad včetně simulovaných session, 403, výřezové atribuce před načtením vrstvy, posunu, cleanup a zákazu exportu. Python 32/34; 2 existující FIT testy blokuje chybějící fitdecode. Nová validace Google 2D prošla.
- Bez reálného Google API klíče či HA nelze ověřit CORS, skutečný renderer Map Card, atribuci/zoom na mobilu ani dostupnost účtu. Neprovádělo se žádné placené volání. Zbývá praktická zkouška v HA.
