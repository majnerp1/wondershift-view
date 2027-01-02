# WonderShift View 0.2.6 — architektura a důvody
Aktuální základ main 550f6bc3921de2dae4c6a43b3d9f7ca6e8b6e798. View je samostatná integrace Home Assistantu, nikoli CAN ovladač ani rekordér. Bridge a Control jsou volitelné zdroje.
## Datové cesty
GPX/GeoJSON/FIT (také gzip) → archive.py, fit_reader.py, ride_identity.py, ride_parameters.py → obnovitelný SQLite index → entity HA/WebSocket → frontend (wondershift-view-card.js, route-map.js, replay3d.js, ride-export.js).
__init__.py registruje verzované statické moduly, WebSocket a download; práci NAS a SQLite přesouvá mimo event loop HA. edit_ride, live_recovery a vehicle_profiles vyžadují správce; změny archivu jsou serializovány runtime.lock. Neoslabovat autorizaci.
## Rozhodnutí a důvody
- Archiv originálů je zdroj pravdy, index je obnovitelný; wondershift-edits.json a wondershift-notes.json drží virtuální změny odděleně. Zálohuj i konfiguraci HA. Ručně potvrzená Live rekonstrukce může vytvořit nový soubor; úklid vyžaduje samostatné potvrzení. Doloženo README 0.2.6 a __init__.py.
- Párování record_links.py: překrývající se čas, volba zdrojů GPS/výšky/rychlosti; segmenty a mezery zachovat. Úprava nesmí odstranit původní telemetrii; dědění jen při skutečném překryvu. Historie 0.1.58/0.2.3.
- FIT: jen explicitní lap_trigger=manual; GPS vzorek do 5 s; značka 16 a text 300 znaků; neznámé a automatické LAP se neoznačují. Vzniklo jako jednoduchá připomínka stiskem tlačítka, text až ve View. Nehádat typ sportu z rychlosti/názvu ani chybějící údaje. Přesná kalibrace 5 s není doložena.
- 2D/3D: společný čas jízdy a telemetrie; vzdálenostní režim nezapočítá drobné posuny pod 0,5 m a zastávky, bez GPS fallback na čas. Původní čas zůstává pro grafy. Přesná hodnota 0,5 m je návrhová a zatím nedoložená měřením.
- Značky 2D/MapLibre s odkazem na skutečný bod a dynamickým layoutem. Nepřebírat zvláštní rozvržení Google 3D; jeho nativní značení a zoom zůstanou. Při zobrazení celé trasy nelze zaručit čitelnost všech značek. Diskuse 27.12 a historie 0.1.54–0.2.2.
- 0.2.5: refresh HA entity/profilu nesmí bezdůvodně přestavět detail a ukončit replay; u skutečné změny odložit aktualizaci do konce/zavření, jiná jízda replay ukončí. Reakce na pozorované samovolné zavření v HA Android. Skutečné HA/WebView ověření čeká.
- 0.2.4: video z povoleného podkladu čeká na aktuální snímek mapy; při chybě neukládat nedokončené video. Žádné přednačítání dlaždic, offline cache nebo externí storage. Google obrazový export zakázán, KML jen vlastní GPS/poznámky, nikoli nativní projekt Earth Studio. Kontrolovat atribuci a oprávnění poskytovatele.
- export_download.py: správce, krátkodobá podepsaná HTTP cesta, dočasný soubor mimo archiv; limit 256 MB, dvě pozice, max 5 minut. Chrání disk a soukromí; přesné hodnoty nedoložené empiricky. Neobcházet omezení běžného webového stahování ani mapových licencí.
- Jazyk, formát, Mini, nastavení a výběr grafů jsou prezentační, nemění primární data.
## Podklady
README.cs.md, docs/advanced.cs.md, CHANGELOG.md (0.2.3–0.2.6), aktuální __init__.py a manifest. Historické důvody z dostupných diskusí jsou první rešerše, nikoli úplný průchod všech vláken. Čísla a funkce u dalších úprav ověřit v aktuálním kódu.


## Historická rozhodnutí a revize platnosti (29.12.2026)
Podklady: cílená rešerše dostupných diskusí View/HA a aktuálního vlákna, aktuální kód. Starší návrhy ani historické výsledky testů nepovažovat za aktuální chování.

| Datum | Důvod / rozhodnutí | Stav v 0.2.6 |
|---|---|---|
| 11.12. | Sjednocení WonderShift; archiv NAS se při přejmenování indexu nemá měnit. | Platí obnovitelnost indexu; přesnou cestu určuje konfigurace, ne starší příklad /media/wondershift/rides. |
| 11.12. | GeoJSON přes entitu HA a Map Card, vlastní podadresář www aby se neplnil root. | Původní návrh částečně překonán novými verzovanými moduly a mapovými zdroji; nezaměňovat starou instalaci za aktuální. |
| 24.–27.12. | Samostatné i časově propojené GPX/GeoJSON/FIT, bez určování sportu podle rychlosti. | Platí. |
| 27.–28.12. | Ruční LAP jako jednoduchá připomínka stiskem tlačítka. Text doplnit ve View, i ručně k bodu; uživatel nechce fotografický deník. Automatické LAP neoznačovat. | Platí; reálný ruční FIT LAP uživatel při testu zapomněl stisknout, funkce tedy čeká na ověření skutečného vzorku. |
| 27.–28.12. | Google dynamické značky ponechat; vlastní rozložení 2D řeší čitelnost, při zoom celé trasy se už dále neladí. | Platí; nedělat vlastní layout pro Google a nevracet automaticky dřívější varianty. |
| 28.12. | Samovolné zavření okna 2D/3D replay vracelo uživatele do analýzy. | 0.2.5 chrání stejnou jízdu během aktualizace HA; příčina ve skutečném HA Android a účinek opravy ještě ověřit. |
| 28.–29.12. | README má být návod, změny společně v jednom changelogu; vlastní formát Earth Studio negenerovat. | Platí; KML jen vlastní data, formát projektu a nativní Google zobrazení nepřebírat. |

Přesné prahy 5 s pro LAP a 0,5 m pro vzdálenostní replay jsou doloženy kódem, nikoliv původním kalibračním měřením.


## Uzavření historické rešerše — 29.12.2026
- 24.12.: uživatel chtěl 3D značky extrémů s čarou k trase, později schválil odsazené/lomené čáry a jednotné rozložení značek. Google nativní dynamické chování později výslovně ponechal; neupravovat jej podle 2D řešení.
- 25.12.: časové propojení FIT/GPX se zachová; kategorie doplňku nesmí měnit kategorii hlavního záznamu. Pozdější 0.2.3 dědí propojení po rozdělení pouze při překryvu. Neodvozovat hlavní typ aktivity z pomocného souboru.
- 27.12.: 0.2.3 – ruční LAP, poznámky, lineární průlet 1/2/5 min, zachování mapových licenčních omezení (bez neoprávněného přednačítání). Aktuální fit_reader.py: skutečný GPS vzorek do 5 s; replay-scenes.js: krok od 0,5 m, bez spojování segmentů přes mezeru. Účel je jasný; přesný empirický původ obou čísel nedohledán.
- 0.2.4: krátkodobý vlastní HTTP export – 256 MiB na soubor, 2 současné pozice, TTL 300 s (export_download.py). Prostor/čas jsou ochranné návrhové limity, nikoli doložená kapacita uživatelova NAS; nezvyšovat bez konkrétního problému.

Zdroje: dohledané prosincové diskuse, CHANGELOG.md, fit_reader.py, replay-scenes.js, export_download.py. Cílená historická rešerše uzavřena; není potřeba doplňovat umělá vysvětlení každé hodnoty.

## 0.2.7 – identita LAP a mapa
Poznámky jsou sidecar wondershift-notes.json. Nový záznam LAP drží referenci [zdroj, segment, bod] a původní čas události; editace mění pouze label/text pod admin zámkem. Propojené záznamy přenášejí identitu, čas zobrazení může být posunutý. Nejednoznačné staré vazby neslučovat. Filtr ovládá každý druh značky nezávisle, až poté se slučuje dvojice.
U map rozhoduje explicitní use_to_export (nikoliv doména), mimo speciální Google 3D. Nativní zoom předán dlaždicovému rendereru; WMS výřez pro tisk je samostatný. Loga se při exportu načítají s CORS, neodstraňovat je kvůli chybě.


## 0.2.8 – časová/vzdálenostní osa a geometrie grafu
Hlášení 1.1.2027: FIT obsahoval 4177 vzorků, 17162 s, 8870,38 m; ve View končila viditelná křivka kolem 6000 m, maximum bylo správně. Pravděpodobný problém CSS calc() na vnořeném SVG, dosud neověřen na konkrétním WebView. layoutChart používá číselný viewBox, x i šířku, stejný výpočet v exportu. Jeden ResizeObserver pro panel, odpojen při odstranění detailu. Krajní dílky zachovány, vnitřní při kolizi skryty.
chartDistance respektuje výhradně summary.distance_source z archive.py: ODO, jinak GPS podle již odladěného výběru (bez opakování prahů). Pro ODO promítá již schválenou původní moto:ODO_KM řadu do metrů od počátečního odometru; chybí-li osa, použije čas, nikoli novou prioritu. GPS používá původní distanceTimeline v metrech (filtr 0,5 m z Replay, proto se může mírně lišit od vzdálenosti v archivu). FIT zůstává samostatný parametr. Binární hledání mapuje v obou směrech; na kraji ODO neextrapoluje. Časové mezery rozdělit před projekcí. Na zastávce není inverze jedinečná, zvolíme poslední čas, krajní body výslovně 0/duration. 2D čas přehrávání a interpolace mapy beze změny. 3D Mini grafy jsou jiný renderer; funkčně se nemění. Zdrojová FIT data ani poloha se nedistribuují v testech.


## 0.2.9 – prezentační revize Analýzy (1. 1. 2027)
Požadavky uživatele: odlišit trasu od modrých běžkařských stop; omezit objem ovladačů; při Replay neměnit pozice parametrů; číst X/Y přímo u kurzoru. `renderMap` má volitelný ovladač jen pro detail, povolené barvy kontroluje `routeColor`, lokální klíč `wondershift-analysis-route-color`. Kopie tras pro mapu a JPG/PDF, původní tracks pro 3D a GPX/GeoJSON. Přepnutí znovu používá původní renderMap a map-ready obsluhu, takže může znovu nastavit pohled mapy, ale nemění čas přehrávání. Buňky hodnot vznikají při změně výběru grafů; stejné vzorky `nearest` včetně tolerance slouží pro číslo pod mapou i Y kurzoru. X přes stejnou projekci a jednotky; vyhrazených 24 px a číselné SVG rozměry přenášeny do exportu, okraje přepočítány bez měření DOM každého snímku. Bez vzorku pomlčka; žádná nová interpolace Y. CAN/ODO/GPS priority, archiv, licence, 3D, časování a seek beze změny.


## 0.2.10 – doladění vzhledu po mobilním testu uživatele (1. 1. 2027)
Snímky 0.2.9 potvrdily přetékání mapového selectu a radiogroup na výšku, pohyb a změnu šířky oranžových bublin grafů. Odsouhlasený návrh: nulové minimum explicitního grid sloupce a pružný select omezený šířkou mapy; ovladače barvy vedle názvu, při nedostatku místa zalomení. Replay používá dva řádky s maximální šířkou posuvníku a časem nad ním, původní 3D tlačítko se přesouvá do druhého řádku vedle selectu, callback a dostupnost nezměněny. Drobné písmo 11 px jako u grafu, jedna společná světle oranžová mřížka; černý text pro kontrast i při tmavém tématu. SVG kurzorová bublina má pevnou šířku, dvě předem rezervované pozice a velikost písma stanovenou rozsahem os; resize/export volá společné rozvržení. Pohyb pouze čáry, hodnoty a jejich tolerance beze změny.


## 0.2.11 – samostatná metadata a sjednocení UI (1. 1. 2027)
Základ main 8a926d02cf524fe63044f5afd4cd49ee0928a811 (79 souborů ověřeno).
- archive_metadata.py: verze 1 obálka `{"version":1,"data":...}` pro vazby a profily. Kontrola struktury nezávislá na SQLite, aby přežily i neaktivní vazby. Původní validační logika editace a pravidla párování zůstávají. Dočasný soubor na stejném NAS, fsync, kontrola obsahu, atomické os.replace a zpětné čtení; jediná zapisující instance HA.
- Migrace při setup: oba zdroje načíst či ověřit, teprve poté uklidit aktivní Store HA. Existující soubor NAS má přednost, i když je prázdný; konflikt do neaktivní zálohy HA. Po úspěchu odstranění klíče links a starý store profilů označen markerem migrated. Prázdný nový archiv lze otevřít bez zápisu; chybějící kořen nebo porušená metadata způsobí opakování setup.
- JS používá původní WS protokol, sdílený layout mapových ovladačů, jeden panel vazeb; počet je z linked_sources (skutečně aplikované doplňky). CZ/EN pomocí t(cs,en), HA translations cs.json/en.json; jiné jazyky potřebují další práci.


## 0.2.12 — Google 2D (2. 1. 2027)
Základ main cb22f6788dc12b993f2aec3d5efe1e6c5cc29616.
- Google 3D používá Maps JavaScript API Map3DElement, nikoli samostatný 3D Tiles renderer. Google 2D je nový typ s pevnou službou Map Tiles API; existující Google 3D klíč lze použít po povolení dalšího API, bez změny úložiště.
- google-tiles.js: session podle klíče, typu, jazyka, regionu CZ; RAM cache pouze tokenu, nikoli obrazu. Sekundové expiry s minutovou rezervou; po posunu/zoomu/resize vznikne nová atribuce a až poté viditelná Leaflet vrstva. Při chybě není náhradní Google vrstva; neexportuje se žádný Google obraz. Krátká 80ms prodleva spojuje události UI, není to měřená optimální hodnota. Cleanup zruší časovače a odstraní vrstvu i atribuci. Žádné přednačítání nebo vlastní offline cache; prohlížeč respektuje HTTP cache hlavičky.
- 3D Replay filtruje typ google2d, Google Map3DElement i MapLibre jinak beze změny. View nadále používá existující route/marker plugin pro obě 2D karty. Textová atribuce Google Maps + copyright API (kompaktní mobilní zobrazení).
