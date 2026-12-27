# WonderShift View 0.2.3

WonderShift View je nezávislá komunitní integrace pro Home Assistant. Vznikla jako kniha jízd pro záznamy z motocyklu pořízené systémem WonderShift.

Stejnou kartu lze použít i pro vlastní archiv souborů GPX, GeoJSON a FIT. Trasy můžeš procházet podle období a kategorie, zobrazit na mapě, upravovat a exportovat. Podle dostupných dat karta ukáže také grafy rychlosti a nadmořské výšky. Z mapy lze vytvořit samostatné PDF formátu A4 pro tisk.

## 0.2.3 — dokončení praktických úprav
- Rozdělené úseky jedné jízdy dědí původní propojení časovaných záznamů, posun a volbu zdrojů, jen při časovém překryvu. Propojení je odvozené, nemění originální nastavení; úpravu lze vrátit. Zděděné pravidlo je v UI pouze pro čtení.
- Přehrávání podle vzdálenosti s cílem 1/2/5 min (2D, 3D a povolený export videa): používá kumulativní délku GPS segmentů, zastávky bez pohybu přeskakuje a synchronizuje původní čas telemetrie. Drobné posuny pod 0,5 m nezapočítává. Bez GPS vzdálenosti přejde na časovaný režim.
- Ruční LAP jen při explicitním FIT lap_trigger=manual; GPS vzorek do 5 s. Automatické a neznámé události neznačíme. Poznámku lze doplnit k bodu nebo vybrat bod u LAP. Krátká značka (16 znaků), volitelný text (300 znaků), odstranění; fialové značky v mapách, GPX/GeoJSON a KML. Ukládají se jako doplněk View v wondershift-notes.json vedle wondershift-edits.json, původní soubory se nemění. Při rozdělení zůstávají u původního bodu. V případě nejednoznačného bodu ukládání odmítne.
- Export videa MapLibre před spuštěním počká nejvýše 8 s na načtení právě zobrazené startovní scény. Neprovádí stahování dlaždic předem ani zvláštní offline cache. V průběhu používá normální načítání mapy; Google export zůstává zakázán.
- Export zachovává skutečný MIME a název, prodlužuje dostupnost dočasného odkazu a nabídne volbu Sdílet soubor, pokud ji prohlížeč pro daný soubor podporuje. Android HA WebView může stále přidělit vlastní název; zobrazuje se zamýšlený název.
- Reálný FIT s ručním LAP, skutečný HA/Android a WebGL export je potřeba ověřit v provozu.

**English:** Inherited timed links for split rides; distance-based playback; explicit FIT manual LAP events and non-destructive point notes; initial viewport readiness for permissible video export; optional native file sharing and filename feedback.

## 0.2.2 — praktické doladění přehrávání a map
- 2D i 3D: rychlosti až 240×, případně časovaný průlet za 1, 2 nebo 5 minut. Video respektuje zvolený časový rozsah. Závěrečný celkový pohled může přidat krátkou pauzu.
- Volba parametrů grafů a značek se nadále pamatuje lokálně; Mini bez dat v aktuální jízdě se nezobrazí, ale konfigurace se zachová. Hodnoty 2D značek jsou ve výchozím stavu zapnuté (existující volba zůstává).
- Blízké značky mají společnou neutrální odkazovou čáru, vlastní hodnotu a barevný bod na skutečné trase. Platí pro Leaflet, MapLibre a mapové exporty; Google 3D značky beze změny.
- Informace u úprav jízd vysvětluje, že zdrojové soubory archivu View nemění.

**English:** Faster 2D/3D replay (up to 240× or target duration 1/2/5 minutes), preserved settings for unavailable Mini parameters, shared callout leaders on non-Google maps, and a non-destructive archive editing explanation.

## 0.2.1 — video MP4/WebM a vlastní trasa pro Earth Studio

- Video: Auto upřednostní MP4 (nejdříve H.264), při nepodporovaném formátu nebo selhání synchronní inicializace zkusí WebM. Volitelně lze vybrat podporovaný formát přímo. Skutečný MIME typ určí příponu; kodek a dostupnost závisí na prohlížeči. Pokud selže již běžící enkodér, export skončí s chybou a lze ručně zkusit jiný formát.
- Názvy podle začátku jízdy v místním čase prohlížeče: `20261225_162259_3D.mp4`, `20261225_162259_3D.webm` a `20261225_162259_ES.kml`. Opakované exporty v témže prohlížeči mají příponu `_02`, `_03` atd. Počítadlo je místní, nezkoumá skutečný obsah adresáře stažených souborů.
- **Earth Studio · KML**: samostatný export vlastních GPS dat celé jízdy (nikoli podle rozsahu videa), oddělené segmenty a nepřemostěné mezery, start/cíl a vybrané značky MIN/MAX/události s platnou polohou, názvem a případnou hodnotou/jednotkou. Vybrané značky se exportují i když je jejich zobrazení v Replay vypnuté. Časy začátku/konce segmentů i značek jsou v popisech KML v ISO UTC; nejde o animaci ani o synchronizaci kamery. Bez mapových snímků, klíčů, Mini, vzhledu grafických značek, grafů, kompletní telemetrie a časované animace; převýšení není použito k umístění trasy, KML je přichycen k terénu. Případné další zastávky nejsou automaticky detekovány.
- Soubor se stáhne prohlížečem a ručně importuje jako KML overlay v [Google Earth Studio](https://earth.google.com/studio/), viz [oficiální návod](https://earth.google.com/studio/docs/advanced-features/overlays-and-kmls/). Kameru, délku průletu a průběh nastavíš tam. Vlastní GPS/GeoJSON/GPX zůstávají dostupné dosavadním exportem. KML není nativní projekt ESP. Přímý zápis na NAS ani automatické odesílání Googlu se neprovádí. Skutečný import a vykreslení KML (zejména čar a popisů) v Earth Studio zatím neověřeny.
- Omezení exportu obrazových podkladů zůstávají původní (Google 3D a známé zakázané mapové zdroje). KML je nezávislé na vybraném mapovém podkladu a neobsahuje jejich obsah. Backend, párování, archiv a kamera View beze změny.

## 0.2.0 — vydání pro praktické testování

- Pouze přeznačení vydání 0.1.59 na 0.2.0 pro praktické testování. Bez změn funkcí, dat, nastavení nebo protokolů.

## 0.1.59 — CZ/EN uživatelská hlášení

- Doplněny překlady stavů archivu, map, editoru tras, náhledů, exportu a popisku překryvu. Backend, archiv a formáty beze změny.

## 0.1.58 — rozdělení jízd a propojení FIT

- Upravené jízdy zachovávají všechny původní časované parametry v rozsahu vybraných bodů (CAN, GPS, Control, Bridge, DBC, FIT), nikoli jen polohu, výšku a rychlost. Opakované souřadnice se párují postupně. Statistika a extrema se přepočítávají pro danou část.
- Starší virtuální úpravy se automaticky znovu načtou z originálu. Zdrojové soubory ani uložený rozsah řezu se nemění.
- Uložené propojení skrytého originálu již neblokuje propojení upravené ani jiné jízdy. Ponechá se pro případ vrácení úpravy. Značky hlavní jízdy zůstávají i při výběru polohy z FIT.
- Výběr GPS/výšky/rychlosti se při odškrtnutí zdroje vrátí na automatiku. Sousední části, které se dotýkají pouze v bodě řezu, se nenabízejí k propojení.

## 0.1.57 — kliknutí na čáru trasy

- Pomocné GeoJSON vrstvy mapy mají vypnutou výchozí akci more-info. Neotevírá se dialog neexistujícího senzoru. Vlastní značky a popisky bodů zůstávají.

## 0.1.56 — oprava načtení karty v HA

- Registrace chybějících statických cest analysis-layout.js a marker-layout.js. Žádné změny konfigurace, dat, map ani funkcí.

## 0.1.55 — 3D Replay: viditelnost trasy a rozměry

- Google 3D: trasa zůstává na skutečných GPS souřadnicích a s kotvením k terénu, ale je povoleno vykreslení zakrytých úseků (mosty, 3D geometrie). Používá se aktuální vlastnost path s fallbackem na coordinates. Po prvním dokončení scény se trasa znovu obnoví a při pauze se aktualizuje do přesného času. Přepnutí podkladu zachová čas a dosavadní režim postupného kreslení, GPS mezery se nepřemosťují.
- Mini: velikost 3–60 % šířky obrazu; menší minimální výška a písmo. Opravené zadané číslo se ihned zobrazí v poli, uložené konfigurace zůstávají.
- MapLibre 3D: velikost kulaté značky 36 CSS px jako Google, odkazová čára 24 CSS px, nikoli větší dle rozměrů monitoru. Zachováno dřívější rozmístění a škálování plátna pro HiDPI/video. 2D mapa, JPG/PDF, kamera, data a exportní pravidla (Google export zakázán) beze změny.

## 0.1.54 — odkazové čáry, čitelné stupnice a skupiny parametrů

- Značky 2D (Map Card / Leaflet), MapLibre 3D a JPG/PDF: výchozí odstup od bodu, odkazová čára v barvě značky a bod na trase. Kolize sousedních značek řeší vodorovný posun; při nedostatku místa také jinou řadou nebo stranou. 2D přepočítává rozmístění při zoomu, posunu a změně velikosti. Při přeplnění nelze zaručit všechny značky bez překrytí; tisk připojí legendu. Google 3D zůstává u dosavadního kotvení a nativního fallbacku API.
- Grafy: přirozené zaokrouhlené dílky, jednotky a rezerva pro delší popisky. Zachována časová vazba Replay a číselné hodnoty záznamu. Desetinné dílky tam, kde je vyžaduje rozsah.
- Výběr značek a grafů seskupen podle zdroje, prázdné skupiny vynechány. Mini 3D používá skupiny v nabídce, značky 3D v rozbalovacích sekcích. Zachovány klíče a uložený výběr. Pouze frontend; žádná změna záznamů, archivů, MQTT, databáze ani párování FIT.

## 0.1.53 — hodnoty na značkách a při tisku

- Vystředěné zkratky ve všech kulatých značkách, malý trojúhelník u horního/dolního okraje. Volba **Zobrazovat hodnoty u značek** v 2D (výchozí vypnuto).
- Hodnota a menší jednotka v zaobleném políčku stejné šířky jako kolečko. V MapLibre 3D i ve videu standardně viditelné; Google 3D použije vlastní značku, pokud ji API nabízí, jinak nativní popisek s hodnotou.
- JPG a PDF zahrnují hodnoty automaticky, i když je interaktivní 2D mapa skrývá. Při kolizi se značky odsunou a propoj značky vede ke skutečnému místu. Pokud se nevejdou, export připojí seznam značek.
- ABS zůstává bez trojúhelníku a bez prázdného políčka hodnoty.

## 0.1.52 — sjednocené značky extrémů

- Bílé kulaté 2D značky s výraznou zkratkou veličiny a malým trojúhelníkem nahoře (max., oranžová) nebo dole (min., modrá). Start a cíl se nemění. Zaznamenaný zásah ABS je fialové kolečko ABS bez trojúhelníku (nikoli min./max.) a v 3D samostatná volitelná událost.
- Po kliknutí se zobrazí název, hodnota a čas; značky se při přesně shodné poloze rozloží vedle sebe.
- Stejné barvy a zkratky v 3D Replay a mapových exportech, samostatná volba minim/maxim i v 3D. Původní volby maxima zůstávají.
- Záznamy, výpočty a identifikátory parametrů se nemění.

## 0.1.51 — plynulý 3D průlet a poloha Google 3D

- Tlačítko **Plynulý průlet** nastaví sledování, klidný filmový úhel kamery, postupné kreslení trasy a značky včetně závěrečného přehledu. Další nastavení zůstávají volitelná.
- Google 3D zobrazuje samostatnou pohyblivou značku polohy, nezávislou na značkách extrémů a zapnutí sledování.
- Kamera má vyhlazenou polohu a směr; filmový režim se neotáčí podle každé změny směru GPS. Google používá výšku záznamu, pokud je dostupná, a aktualizuje kameru nejvýše přibližně 30× za sekundu.
- Při výpadku platné polohy značka zmizí, nepřemosťují se mezery. Export Google zůstává zakázán.

## 0.1.50 — typ aktivity, sportovní parametry a formát Mini

- **Typ aktivity** FIT čteme ze standardních zpráv session/sport; GPX z
  explicitního trk/type. Moto lze poznat z vlastních číselných motocyklových
  parametrů. Běžné sporty seskupujeme (Moto, Kolo, Pěší, Běh, Běžky, Lyže,
  Plavání atd.), další explicitně pojmenované sporty zůstanou čitelné.
  Nezařazujeme podle rychlosti, názvu souboru nebo připojeného Bridge.
  Pokud typ ani složka nejsou uvedeny, platí Bez kategorie. Stávající složky
  zůstávají volitelnými kategoriemi, tedy stejný soubor může mít typ i vlastní
  složkovou kategorii. Soubor se nikam nepřesouvá a součty počítají jízdu jen
  jednou. Filtr kategorií platí pro knihu, statistiky i mapu. Obnovitelný
  SQLite index se při příští indexaci přepočítá na verzi 6.
- **Sportovní parametry** používají samostatné skupiny FIT a GPX (původní
  DBC je nadále skutečná DBC telemetrie). Běžné položky mají čitelné
  popisky v CZ/EN, technické neznámé položky FIT jsou standardně skryté,
  ale lze je zapnout v detailu jízdy (platí také pro 3D). Význam
  nedokumentovaných polí nehádáme. Dříve uložené volby grafů, značek a
  Mini se převedou, pokud je nový klíč jednoznačně dostupný.
- **Časové propojení** není závislé na typu aktivity/složce; typ hlavního
  záznamu zůstává při doplnění hodnot z FIT nezměněný.
- **Mini v 3D Replay**: počet desetinných míst 0–3 pro každou dlaždici,
  stejný při přehrávání i v exportu. Výchozí nadmořská výška, tep a otáčky
  jsou celé, rychlost a teplota na jedno, tlak v bar na dvě desetinná místa.
  Volba se ukládá lokálně. Jazyk View určuje desetinný oddělovač.
- Žádné automatické stahování z Garmin Connect, změny MQTT ani změny
  Control/Bridge/Lab. FIT dekodér je stále fitdecode 0.11.0. Zdroje standardu:
  https://developer.garmin.com/fit/ a https://github.com/garmin/fit-python-sdk.
  Testy nových funkcí používají náhradní FIT dekodér, skutečný GPX a regresní
  kontrolu časového propojení. Dva původní binární FIT testy zde vyžadují
  nedostupnou závislost fitdecode; reálný FIT a WebGL ověř na HA.

## 0.1.49 — volitelné filmové 3D Replay

- Na horní liště je volba **Sledování jízdy / Filmový průlet**. Film začíná
  pohledem na trasu, přiblíží se k pohybu jezdce a používá šikmý pohled
  s předstihem směru. Původní sledování zůstává výchozí. Ruční posun kamery
  v MapLibre vypne sledování, znovu je lze zapnout.
- V sekci **Průlet a značky** nezávisle zapni postupné vykreslování trasy,
  celkový pohled na konci nebo značky. Značky vyber z dostupných časovaných
  parametrů: maximum rychlosti CAN/GPS, výšky, tepu, otáček a dalších;
  u náklonu největší absolutní hodnota se zachovaným znaménkem. Start a cíl
  jsou volitelné. Značky se ukazují v okolí času průjezdu a v celkovém pohledu.
  Pokud čas skutečného maxima nemá platnou polohu, značka nevznikne; poloha
  mezi vzorky se interpoluje pouze v rámci GPS segmentu (mezera nejvýše 120 s).
  Při překryvu se popisky skládají nebo se některé potlačí. Výběr i režim jsou
  zapamatovány lokálně v prohlížeči; chybějící parametry se nedopočítávají.
- MapLibre kreslí popisky a svislé spojnice na stejném plátně jako Mini,
  takže jsou zahrnuty v exportu WebM. Při celkovém pohledu na konci celé
  jízdy export podrží poslední scénu přibližně dvě sekundy. Google používá
  nativní 3D značky a export zůstává zakázán. Jiná licenční omezení zůstávají.
- Mění se pouze View (frontend a registrace nového JS modulu), ne archiv,
  MQTT, Control, Bridge ani Lab. MapLibre verze zůstává stejná.
- Ověření: testy čistých výpočtů a test UI s náhradami mapového enginu,
  DOM a rekordéru. Živý WebGL, Google 3D a skutečný export v prohlížeči je nutné
  prověřit na HA; zde není dostupný běžící Chromium. FIT testy nebyly
  spuštěny úspěšně kvůli chybějící závislosti fitdecode v testovacím prostředí.

## 0.1.48 — přehlednější mapové zdroje

- Formulář má popisky nad poli, responzivní rozložení a oddělené akce.
- Google 3D zobrazuje jen název, typ, klíč a aktivaci; export je vypnutý.
  Pro WMS se zobrazí pole vrstvy, ostatní rastrové zdroje je nepotřebují.
- Uložené zdroje, klíče, MapLibre, Google engine, MQTT, archiv a API zůstávají beze změny.

## 0.1.47 — 3D Replay, FIT, propojení časovaných záznamů

- **FIT / FIT.GZ**: soubory ulož do stejného archivu jako GPX/GeoJSON. Indexujeme
  časované rekordy (poloha, rychlost, výška a numerické parametry jako tep).
  Čteme skutečný binární FIT pomocí připnuté závislosti fitdecode 0.11.0
  (HA ji instaluje při načtení integrace). FIT se neslučuje automaticky se
  stejně pojmenovaným GPX. Neznámé nebo nečíselné údaje nedoplňujeme.
- **Propojené časované záznamy** v detailu: správce vybere časově se překrývající
  záznam, volitelně upraví jeho čas o sekundy (kladné = později). Nastavení
  zdroje polohy, výšky a rychlosti: automaticky (hlavní, při chybějící řadě
  doplněk), hlavní nebo konkrétní záznam. Ostatní dostupné řady jsou v grafech
  a Mini pod svým zdrojovým názvem. Změny jsou virtuální, bez přepisu originálů.
  Odpojení zrušíš odškrtnutím. Doplňkové záznamy jsou standardně skryté v knize
  (volitelně zobrazitelné); součty je nepočítají dvakrát. Indexované původní
  souhrny se nemění, při výběru zdroje se mění zobrazená časová řada/poloha.
  Automatika nenahrazuje jednotlivé mezery v existující řadě. Vnořené či
  vícenásobné propojení téhož doplňku není povoleno. Sloučení časů není závodní
  ani laboratorní synchronizace; posun ověř vizuálně.
- **Mapové zdroje** v knize jízd (správce): XYZ, WMTS s běžnou XYZ šablonou,
  WMS 1.1.1 (EPSG:3857), Google 3D (API klíč). URL může mít zástupný
  `{api_key}`. Správa je uložena odděleně v HA `.storage/wondershift_view.settings`
  společně s propojeními. Zálohuj tento soubor spolu s nastavením HA.
  Klíč není v YAML ani v senzoru, není však šifrovaný a autorizovaný klient
  HA ho může načíst. Používej klíč omezený na příslušné API a původ.
  Dřívější mapy z YAML zůstávají dostupné. Zobrazení 2D používá HACS Map Card;
  3D používá vlastní engine, dodavatel dlaždic musí podporovat CORS.
  Pro Online je volitelná stejná nabídka podkladů: v konfiguraci strategie
  `shared_online_map: true` (poslední poloha, bez 2h historie). Výchozí
  nativní mapa HA s historií zůstává beze změny.
- **3D Replay** v detailu jízdy: pouze pro časovanou polohu. Samostatný
  přehrávač; OpenFreeMap a výškové dlaždice Mapzen, volitelně vlastní
  raster/WMTS/WMS nebo Google Maps 3D s vlastním klíčem. Kamera, posuvník,
  rychlost, volitelná kvalita a editovatelné Mini (číslo, budík, sloupec, graf,
  poloha, velikost, krytí, maximum). Nastavení Mini a kamery je místní prohlížeči.
  3D mapy potřebují WebGL a internet k mapovým podkladům. MapLibre GL JS
  5.6.1 (BSD-3-Clause, distribuční licence v frontend/MAPLIBRE-LICENSE.txt)
  je přibalen v originální distribuční podobě, načte se až po otevření 3D.
  Aktualizujeme jej spolu s ověřenou verzí View; není závislý na CDN knihovny.
- **Experimentální export WebM** (bez zvuku): časový rozsah, rychlost,
  720p/1080p, formát na šířku/výšku, 25/30 FPS. Vyžaduje MediaRecorder
  a podporovaný videoenkodér prohlížeče; vzniká v reálném čase podle rychlosti
  přehrávání. Export mapy pouze při výslovném povolení zdroje, Google a známé
  URL Mapy.cz/Mapy.com jsou blokovány. Respektuj podmínky zdrojů a atribuci.
  Výstup je experimentální; test v headless prohlížeči nepřinesl platný soubor
  WebM. Reálný prohlížeč, Google klíč, živé dlaždice a Home Assistant je nutné
  ještě ověřit. Normální 2D mapy a dosavadní přehrávání jsou nezávislé.
- MQTT, Bridge, Control a Lab beze změny.

## 0.1.46 — profily, výběr telemetrie a přehrávání jízd

- Neukončené jízdy / Live zálohy: tlačítko seznam otevře i sbalí.
- Kniha jízd: samostatná sbalitelná sekce **Profily motocyklů**. Lze zadat název, volitelný VIN, přiřadit plnou MAC Bridge od zvoleného data a převést jej na jiný motocykl. Historická přiřazení zůstávají zachována; intervaly se nesmí překrývat. Profily spravuje správce HA; jsou uloženy v HA, nikoli do archivu. Detail umožňuje ruční přiřazení. Priorita: ruční volba, jednoznačný VIN, výslovně zaznamenaná plná MAC s platností pro celou jízdu. Bez identity se nic nepřiřadí odhadem. Současný Control MAC do archivů běžně neukládá. Simulace se nepřiřazuje automaticky.
- Samostatné konfigurovatelné dynamické karty: výběr zařízení, profilu a konkrétních entit; původní automatický dashboard a MQTT topicy zůstávají beze změny.
- Detail jízdy: dynamický seznam numerických parametrů pro grafy a značky minim/maxim na mapě, pokud je dostupná poloha. Rychlost automaticky používá CAN a při chybějících datech GPS; lze zvolit CAN, GPS nebo oba (samostatné grafy). Jednotky DBC dle souboru, chybějící údaje se nedoplňují.
- Časový posuvník a přehrávání 0,25× až 30×, kurzor grafů, poloha a vybrané hodnoty z uložených dat. Přehrávání vyžaduje časové údaje; skutečné mezery se nepřekrývají vymyšlenými hodnotami. Kliknutí do časového grafu nastaví polohu v čase.
- Běžné GPX/GeoJSON nadále fungují bez profilu a VIN. S časovanými GPS body lze zobrazit GPS rychlost, výšku (je-li uložena), průběh a mapu. Nečasované trasy zůstávají prohlížitelné bez časového přehrávání.
- Aktualizace odvozeného indexu na verzi 5 jednorázově přepočítá souhrny. Zálohuj integraci, index a HA úložiště profilů; původní formát jízd ani MQTT se nemění. Nové ovládací prvky CZ/EN, starší texty zatím nejsou přeloženy kompletně.
- Testy: Python (archiv, index, GPX, Live a profily) a Node (dashboard, sekce a identita). Skutečný Home Assistant a vizuální ověření mapy je nutné provést po instalaci.

## 0.1.45 — VIN a Live v kategoriích
Filtr VIN (včetně Bez VIN) ovlivňuje knihu, mapu, graf období a souhrn. VIN není část adresáře. Control může ukládat například do WonderShift/rides/Moto, View sleduje WonderShift/rides. Live obnova respektuje kategorii; rekonstruovaný soubor je ve stejné kategorii a roční složce. Full má přednost při stejném ID a umístění. Control uklízí Live po potvrzeném Full; View samo rekonstruovaný soubor nemaže. [Upozornění](UPOZORNENI.md).

## Nové v 0.1.44 — ruční rekonstrukce Live
Jako správce v knize jízd otevři **Neukončené jízdy / Live zálohy**.
Obnovuj pouze ukončenou/ztracenou jízdu. View ověří offsety, GZIP, CSV a nezměněné segmenty, výsledný _recovered_ride.geojson.gz zachová původní ID v roční složce. Zobrazí označení Rekonstruovaná. Zálohy zůstanou až do samostatného potvrzení úklidu; změněné segmenty se nemažou. Pokud později dorazí Full GPX/GeoJSON, dostane přednost před rekonstrukcí. Obnova nezahrnuje neodeslané vzorky. Live soubory a .part nejsou běžné jízdy.

## Nové v 0.1.43: GZIP archivy
Na NAS čte původní GPX/GeoJSON i .gpx.gz/.geojson.gz; není potřeba ručně rozbalovat. Při shodném ID a složce se zobrazí jediná jízda (GeoJSON má přednost, pak novější soubor). SQLite ukládá pouze souhrny a identitu souboru. Detail se načítá na vyžádání. Průběžné .live.csv.gz ani .part se neindexují. Dashboard a MQTT beze změn. Aktualizuj View před zapnutím GZIP v Control 0.3.35.

## Nové v 0.1.42: libovolný vlastní dashboard s dynamickými bloky

Plně automatický dashboard 0.1.41 stále funguje. Nově můžeš nechat vlastní
dashboard v režimu standardního HASS editoru a **přidávat jen ty dynamické
části WonderShift, které potřebuješ**. Ostatní karty, budíky, grafy, mapy,
tlačítka a rozmístění si upravuj v HASS bez úprav zdrojového kódu.

### 1. Samostatná dynamická karta (doporučeno pro HA 2026.10 a starší)

V existujícím dashboardu otevři Přidat kartu → **WonderShift Telemetry**,
popřípadě použij Ruční kartu a vlož:

```yaml
type: custom:wondershift-telemetry-card
source: bridge
group: telemetry
```

Karta vkládá původní nativní HA karty do standardního vertical-stack.
Přidání nebo odebrání registrované entity automaticky přestaví blok; běžná
změna hodnoty nevyvolá jeho rekonstrukci. Dostupnost řeší nativní HA karty.
Samostatnou kartu lze přemístit, smazat nebo změnit její nastavení v editoru.
Ukázka celého hybridního dashboardu: `dashboard-hybrid.yaml` (URL
`wondershift-vlastni`, případně změň cesty knihy a analýzy).
V současném dashboardu nemusíš kopírovat ani měnit knihu jízd či mapy.

### 2. Nativní dynamická sekce

V HA 2026.11+ je podporovaný výběr komunitních automatických sekcí
v grafickém editoru. Vyber **WonderShift Telemetry**.
Případně vlož do `sections:` vedle běžných manuálních sekcí:

```yaml
- strategy:
    type: custom:wondershift-telemetry
    source: control
    group: telemetry
    display: tiles
```

Ukázka: `dashboard-sections.yaml`.
Pokud tvůj frontend nepodporuje strategii sekce, použij samostatnou kartu
z bodu 1. Generované vnitřní karty se řídí konfigurací bloku; individuální
ruční karty přidej vedle bloku nebo v jiné manuální sekci.

### Společné možnosti

| Volba | Význam |
|---|---|
| source | `all` (výchozí), `bridge`, `control` |
| device_ids | Seznam ID zařízení z registru HA (nebo jeho plné MAC nebo staršího krátkého suffixu); prázdný = automaticky všechna. Editor vybírá ID registru. |
| group | `telemetry` (výchozí), `diagnostics`, `controls`, `location`, `saved`, `other`, `all` |
| display | `entities` (výchozí), `tiles`, `map` (vybere trackery bez ohledu na group) |
| title | Vlastní volitelný nadpis |
| show_device_heading | `true` (výchozí), `false` |
| show_unavailable | `true` zobrazit, `false` skrýt; bez volby se skrývají pouze nedostupné živé hodnoty. Diagnostika zůstává viditelná. |
| include / exclude | Seznam vzorů entity_id, * a ?; prázdné include = všechny, exclude má přednost. Editor přijímá vzory oddělené čárkou. |

Ve strategii sekce i v samostatné kartě je vizuální editor těchto parametrů.
Volby ovlivňují pouze zobrazení, nikoli konfiguraci CAN/MQTT, historii či
záznam jízd. U neplatného/momentálně chybějícího zařízení se nevymýšlí náhradní
MAC, blok může zůstat prázdný; výchozí režim je automaticky všechna zařízení.

### 3. Plně automatický dashboard

Nadále platí stejný soubor `dashboard-auto.yaml` a stejná strategie
`custom:wondershift-view`. Původní `dashboard.yaml` zůstává beze změny.

### VIN a explicitní identita zařízení v jízdách

MAC je primárně identita zařízení v online registrech. Od 0.1.46 lze
použít explicitní úplnou MAC Bridge ze záznamu, pokud ji skutečně obsahuje.
View ji nikdy nedoplňuje do původních souborů ani ji neodvozuje z aktuálního
připojení. VIN a jeho zdroj zůstávají volitelné.

## Z 0.1.41: automatický dashboard

Bridge 1.0.0 a Control 0.3.26 již publikují MQTT Discovery. View jejich
senzory nepřepisuje a nevytváří druhé kopie. Používá registr zařízení a entit,
standardní HA karty (entities, map, heading, button, conditional, entity-filter)
a strategii pro dynamické sestavení dashboardu. Jediná nová vlastní
diagnostická entita pro každý Bridge je čas posledního přímého MQTT kontaktu.

### Instalace / zkouška bez poškození existujícího dashboardu

1. Aktualizuj složku integrace a restartuj HA jako dříve. Neměň cestu k
   archivu ani nemaž stávající MQTT zprávy, entity, dashboard, pomocníky nebo
   SQLite. Doporučená záloha původní složky integrace a indexu.
2. V HA (2026.5+) otevři **Nastavení → Dashboardy → Přidat dashboard**,
   z nabídky komunitních dashboardů vyber **WonderShift View**. Použít lze
   i nový prázdný dashboard a jeho editor nezpracované konfigurace s
   obsahem souboru `dashboard-auto.yaml`. Nejdřív založ nový dashboard
   vedle původního. Původní `dashboard.yaml` zůstává beze změny.
3. Záložky Online, Kniha jízd, Analýza jízd, Control a Bridge jsou vytvořené
   automaticky. V Online klikni na tlačítko zařízení pro detail. V Control
   a Bridge jsou samostatné skupiny všech rozpoznaných zařízení. Žádné
   názvy entit s pevnou MAC ani pomocníci se nekopírují z původního YAML.
4. Nové či odebrané entity se projeví po změně registru na HA, který
   automatickou regeneraci strategií podporuje. Pokud je starší frontend
   ještě neobnovil, obnov stránku. Změny samotných hodnot obsluhují nativní
   karty. Neplatné a nedostupné telemetrické hodnoty živý přehled skryje;
   diagnostika nedostupnosti a historie zůstávají. Pokud výrobce neodstraní
   retained discovery (např. starý Control), může entita zůstat v registru;
   View ji nemaže. Známé retained hodnoty (např. palivo, odometr, tlak či napětí)
   mají vlastní kartu „Poslední uložené hodnoty“. Ostatní senzory respektují
   dostupnost publikovanou zdrojem; View neodvozuje čas živého vzorku z hodnoty.
5. Poslední kontakt Bridge se uloží až při skutečném přijetí neprázdné
   systémové zprávy s plnou 12znakovou MAC v topicu a platnou dobou běhu.
   Retained zprávu při přihlášení ignoruje. Hodnota se obnovuje po restartu
   HA. Starší 4znakové identity se mohou zobrazit ve stávajícím registru,
   ale nevytváříme jim nový kontakt ani je automaticky nepárujeme s plnou MAC.
6. Vlastní mapové podklady z existujícího dashboardu jednorázově zkopíruj do
   `strategy.map_card` (stejný blok pro knihu i analýzu); výchozí podklady
   EOX/ČÚZK a OSM zůstávají. API klíč Mapy.com z osobního YAML není součástí
   veřejného balíčku. Volitelně lze do `strategy.vehicles` vložit mapu
   VIN → uživatelský název motocyklu, např. `ABC1234: Moje motorka`.
   VIN se zobrazuje i bez této volby; model motocyklu se z krátkého VIN neodhaduje.

Při spojení plné MAC Bridge a Control zobrazují Online primárně telemetrii
Control. Při ztrátě všech odpovídajících živých stavových senzorů záznamu
zobrazí nativní podmíněná karta přímou telemetrii Bridge. Pokud dostupnost
Control nelze zjistit, zobrazí oba jasně oddělené zdroje. Nikdy neslučuje
různé MAC podle pouhé koncovky. Záložky jednotlivých zdrojů zůstávají nezávislé.
Nativní dashboard využívá češtinu/angličtinu podle HA; stávající české
texty v kartě archivu nebyly v této verzi překládány.

### Jízdy – jen volitelná identita

Existující záznamy, výpočty a editor se nemění. Čte se řídký VIN/VIN_SOURCE
z exportu Control 0.3.26 (GeoJSON `properties.esp`, GPX `ww:s/ww:v` ve
skupině esp). Od 0.1.46 se čte i explicitní plná BRIDGE_MAC, pokud je v záznamu.
Jméno motocyklu může pocházet z explicitního vehicle_name nebo z uživatelské
mapy VIN. Více hodnot a simulace jsou rozlišeny; nepřebírá se identita právě
připojeného Bridge. Staré GPX/GeoJSON bez metadat, jiné dopravní prostředky,
kombinované trasy a upravené jízdy nadále fungují. U složených jízd, které
nemají vlastní zaznamenanou identitu, se údaj nedoplňuje odhadem.
Index SQLite se při přechodu na 0.1.46 jednorázově přepočítá
na interní verzi 5. Schéma tabulky,
GPX, GeoJSON, editace a mapové výpočty se nemění.

### Testy

Hostové testy v adresáři tests:
- node tests/dashboard.test.mjs — více zařízení, plná i krátká identita,
  dynamické změny registru, přejmenování, hidden/disabled, prázdný registr,
  nativní karty a nezměněné přesměrování knihy/analýzy.
- python tests/test_archive_identity.py — běžný GPX, řídký VIN, simulace,
  ignorování MAC, migrace existujícího indexu bez změny výsledků.
- node tests/section.test.mjs — nezávislé bloky, filtry, zobrazení,
  registry, registrace a simulovaný editor/karta bez běžné rekonstrukce.
- python tests/test_bridge_contact.py — simulace HA MQTT a obnovy kontaktu,
  více Bridge, neplatné a retained zprávy.
- Python compileall a Node syntax check.

Skutečná instalace na HA, MQTT Discovery v uživatelské síti a vizuální
ověření dashboardu zatím neproběhly (HA runtime zde není dostupný).
První zkoušku proveď ve vedlejším dashboardu. Při případném návratu stačí
vrátit původní složku integrace; index zůstává kompatibilní (stejná tabulka),
přidané metadatové klíče stará karta ignoruje.

## První instalace

1. Připoj SMB úložiště jako **Média** v **Nastavení → Systém → Úložiště**. Pokud připojuješ přímo složku jízd jako `WonderShift`, cesta je `/media/WonderShift`. Pokud připojíš celé sdílení pod názvem `wondershift`, použij `/media/wondershift/rides`.
2. V **Nastavení → Marketplace → Přidat z odkazu** přidej `https://github.com/majnerp1/wondershift-view` a nainstaluj integraci. Pro ruční instalaci zkopíruj celou složku `custom_components/wondershift_view/` vedle ostatních integrací.
3. Restartuj Home Assistant. V **Nastavení → Zařízení a služby → Přidat integraci** vyber **WonderShift View** a zadej skutečnou cestu k archivu.
4. Po načtení integrace obnov dashboard. Karta se načte automaticky a v nabídce **Přidat kartu** ji najdeš pod názvem **WonderShift View**. Vyber zobrazení **Kniha jízd** nebo **Analýza**.
5. Pro ukázkový dashboard vytvoř dashboard s URL `wondershift-view` a vlož `dashboard.yaml` do **Editoru nezpracované konfigurace**. Při jiné URL uprav cesty mezi knihou jízd a analýzou.

## Aktualizace

1. V **Nastavení → Aktualizace** nainstaluj novou verzi WonderShift View z Marketplace a restartuj Home Assistant. Karta a logo jsou součástí integrace.
2. Při přechodu z 0.1.10 nebo starší odeber z **Dashboardy → Zdroje** ruční záznamy pro `wondershift-view-card.js`. Pokud starší dashboard obsahuje samostatnou Map Card **Trasa jízdy**, můžeš ji odebrat a využít vestavěnou mapu v analýze.
3. Obnov stránku dashboardu. Adresa automaticky načítané karty používá verzi integrace.
4. Při vydávání na GitHub nahraj obsah ZIPu do stávajících cest, potvrď změny a zveřejni Release s tagem odpovídajícím verzi v manifestu, například `v0.1.42`.

## Archiv a mapa

- Index se sestaví při spuštění. Další aktualizaci spustí tlačítko **Obnovit archiv** nebo MQTT oznámení `wondershift/+/android/archive/last_ride`, pokud je v HA nastavená integrace MQTT. Oznámení funguje jako signál k prohledání archivu. Soubor se načte znovu až při změně velikosti nebo času souboru.
- SQLite `wondershift_rides.sqlite` je v konfigurační složce HA. Seznam zahrnuje kořen archivu i roční podsložky. Odpovídající GPX a GeoJSON stejné jízdy v jedné složce vytvoří jediný řádek.
- Kniha jízd filtruje podle místního času prohlížeče. Odometr má přednost, pokud rostl bez poklesu, oba krajní vzorky jsou do 30 s od začátku a konce a výsledek odpovídá alespoň základní kontrole pohybu. Jinak se použije GPS. Doba starších exportů je rozdíl časů prvního a posledního uloženého vzorku.
- Map Card dostává čáru trasy a standardní GeoJSON body pro start, cíl, zaznamenané zásahy ABS a nejvyšší absolutní náklon. Popisky bodů používají vlastnosti GeoJSON. Výstup se vytváří až při výběru jízdy. Pokud nejsou potřebná data v záznamu, příslušné body nebo grafy se nezobrazí.
- Výběr jízdy je společný pro dashboard v této instanci HA. Datum a filtr si pamatuje každá karta prohlížeče zvlášť.

Kniha jízd zobrazuje kilometry za jednotlivé dny týdne nebo měsíce a za jednotlivé měsíce roku.

Analýza zobrazuje výškový profil GPX podle vzdálenosti, pokud body obsahují nadmořskou výšku. Z časů bodů GPX se počítá začátek a délka jízdy.

## Mapy

- Nad seznamem jízd je mapa filtrovaného období. Výřez se přizpůsobí všem trasám. Trasa má stejnou barvu jako puntík u jízdy v seznamu.
- Pro přehled se přenáší zjednodušené souřadnice. Původní záznam se načte až při otevření analýzy, kde mapa zobrazí celou trasu i značky Start a Cíl.
- Mapové podklady se načítají od poskytovatele zvoleného v kartě.

V analýze lze samostatně zapnout grafy a značky na mapě. GPX poskytuje výšku a GPS rychlost odvozenou ze vzdálenosti a času mezi po sobě jdoucími body stejného segmentu. GeoJSON z Control poskytuje výšku jako třetí souřadnici vzorku a zaznamenané rychlosti GPS a CAN.

### Map Card

Pro mapu jízd nainstaluj v HACS **Map Card** od nathan-gs a obnov dashboard.
WonderShift View ji vloží do své karty a předá jí výsledky filtru nebo vybranou trasu se značkami.
Volitelné nastavení podkladu patří v YAML karty WonderShift pod `map_card`.
Výšku mapy lze upravit ve vizuálním editoru karty nebo v YAML pomocí `map_card.card_size`, například hodnotou `9` pro vyšší mapu. Výchozí velikost Map Card je `5`.
Pod tímto klíčem lze použít například `tile_layer_url`, `tile_layer_attribution` a `tile_layers`.

Vestavěný podklad je OpenStreetMap. Ukázkový dashboard přidává přes YAML také satelitní podklad EOX a ortofoto ČÚZK. Vlastní vrstvy lze přidat do seznamu `map_card.base_maps`. Prohlížeč si pamatuje poslední zvolený podklad i typ období knihy jízd. Při novém otevření karty se použije dnešní datum. Upravené jízdy mají modré podbarvení a zbývající úseky oranžové.

Kniha jízd nabízí pod mapou rozsahy data, vzdálenosti, doby a maximální rychlosti (CAN, jinak GPS). Zaškrtnutím u jízdy lze měnit zobrazení na mapě bez změny seznamu. „Na mapu vše z filtru“ průběžně zobrazuje filtrované jízdy.

Detail jízdy zobrazí popisek při najetí na běžný bod trasy a při klepnutí na mobilu, podle dostupnosti s časem, rychlostí a výškou.

### Vlastní mapový podklad

V YAML dashboardu můžeš přidat více služeb WMS, WMTS nebo XYZ. Každá položka je vlastní volba v přepínači podkladu a má mít jedinečný název.

```yaml
map_card:
  base_maps:
    - name: Ortofoto
      type: wms
      url: "https://provider.example/wms"
      layers: "ortofoto"
      attribution: "© Poskytovatel ortofota"
      infourl: "https://provider.example/ucet"
      use_to_export: false
    - name: Turistická mapa
      type: wmts
      url: "https://tiles.example/{z}/{x}/{y}.png?key=TVUJ_KLIC"
      attribution: "© Poskytovatel turistické mapy"
```

`infourl` je volitelný odkaz **Info** u vybraného podkladu. Pokud poskytovatel očekává klíč v URL, zadej ho do soukromé konfigurace dashboardu. Pro export vlastního podkladu nastav `use_to_export: true`, pokud ho poskytovatel dovoluje. Při chybějící volbě nebo hodnotě `false` se trasa exportuje na neutrálním pozadí. Pro všechny vlastní vrstvy, včetně WMS, vyplň `attribution` podle požadavků poskytovatele. Starou volbu `map_card.mapy_api_key` nahraď obecnou položkou v `base_maps`.

Ve vizuálním editoru karty vyber typ podkladu a doplň název, URL a zdroj mapy. Pro WMS zadej základní URL služby a technický název vrstvy. Služba musí podporovat WMS 1.1.1 s EPSG:3857. Pro WMTS / XYZ zadej šablonu URL pro dlaždice Web Mercator s úrovní zoomu, sloupcem a řádkem. Karta přijímá zástupné hodnoty `{z}/{x}/{y}` nebo `{TileMatrix}/{TileCol}/{TileRow}` v pořadí vyžadovaném službou. Matice musí odpovídat číslování XYZ. Adresa GetCapabilities sama o sobě nestačí.

Podklad se objeví ve výběru map. Aby se dlaždice promítly i do tisku, server musí povolit načítání obrázků přes CORS. Když podklad selže, export vykreslí trasu na neutrálním pozadí.

V mapě přehledu zobrazí najetí nebo klepnutí u trasy její údaje. Při překryvu se ukáže až pět nejnovějších odpovídajících jízd a počet dalších.

### Export jízdy

Kniha jízd nabízí **Mapa A4 · PDF** pro trasy, které jsou po použití filtrů a zaškrtátek skutečně vykreslené na mapě. PDF zachová barvy tras a vybraný mapový podklad. Obě karty mají stejnou nabídku vestavěných podkladů a sdílejí poslední volbu v prohlížeči. Pro stejnou nabídku vlastních vrstev použij shodná nastavení `map_card` v obou kartách. Ukázkový soubor `dashboard.yaml` obsahuje společný blok.

Volby **+1** a **+2** u nastavení **Detail podkladu A4** načtou pro tiskovou mapu dlaždice z vyšší úrovně zoomu, pokud ji zdroj nabízí. Výřez, orientace a měřítko trasy zůstávají stejné. Pokud detailní dlaždice selžou, export postupně zkusí nižší úrovně stejného podkladu. Výchozí volba je **Běžný** a týká se dlaždicových podkladů. U WMS se použije běžný tiskový požadavek.

Tlačítko **Mapa A4 · PDF** vytvoří samostatnou tiskovou mapu celé trasy se zapnutými značkami. Orientace A4 se vybere podle toho, jak se trasa vejde do mapy. Dlaždice se načítají znovu podle výřezu pro tisk. Souhrn jízdy je v úzkém záhlaví s malým logem. Trasa je červená bez obrysu. Název souboru má podobu `2026-12-11_zaznam-trasy_mapa-a4.pdf`. Mapa A4 nenačítá dlaždice z veřejného serveru OpenStreetMap. Pro tisk s podkladem zvol vlastní zdroj s `use_to_export: true`, jinak se trasa vykreslí na neutrálním pozadí.

V detailu jízdy s trasou jsou tlačítka GPX, GeoJSON, JPG a PDF. GPX a GeoJSON
vytvářejí nový soubor ze zobrazených dat a zachovají oddělené segmenty.
JPG a PDF zachytí výřez mapy, zapnuté značky, souhrn, označení podkladu a volitelně zobrazené grafy. PDF používá A4 na výšku a grafy rozkládá pod sebe na další stránky podle místa. Název grafického exportu začíná datem jízdy, například `2026-12-11_zaznam-trasy.pdf`.
Běžný grafický export může použít dlaždice OpenStreetMap z aktuálního pohledu s úplným kreditem. Při nedostupnosti podkladu použije neutrální pozadí.

### Editor jízd

Správce HA otevře v Knize jízd **Upravit jízdy**. Přidá celé zdrojové jízdy
nebo rozsahy očíslovaných bodů jednotlivých segmentů, seřadí úseky a zvolí
**Náhled** či **Uložit jako upravenou jízdu**. V detailu původní jízdy je také
**Rozdělit jízdu**, kde vybere segment a bod řezu.

Úpravy jsou v souboru `wondershift-edits.json` v kořeni archivu. HA potřebuje
právo zápisu do této složky. GPX a GeoJSON zdrojů zůstávají beze změny.
Použité úseky se v přehledu zobrazují v upravené jízdě a nepoužité v položce
se zbývajícími úseky. Přes detail upravené jízdy lze stáhnout GPX, GeoJSON
nebo JPG a tlačítkem **Vrátit úpravu** obnovit zdrojové jízdy v přehledu.

V editoru lze otevřít náhled celé zdrojové jízdy. Po najetí nebo klepnutí u trasy ukáže popisek číslo původního segmentu a bodu a podle dostupnosti čas, rychlost a výšku.

Upravené jízdy jsou v seznamu světle modře podbarvené. Grafický export nabízí JPG a PDF. Volba **Přidat zobrazené grafy** použije právě zaškrtnuté grafy. V JPG jsou pod mapou, v PDF má mapa a každý graf vlastní stránku.

JPG a první strana PDF mají nad mapou záhlaví WonderShift s logem a datem vytvoření exportu.


### Kategorie archivu

View načte GPX a GeoJSON z kořene archivu, ze stávajících ročních složek a z pojmenovaných kategorií, například `rides/Moto`, `rides/Kolo` či `rides/Pěšky`. V kategoriích lze soubory uložit přímo nebo do roční podsložky, například `rides/Moto/2026`. Výběr kategorie v Knize jízd se vytvoří podle načtených souborů. Prohlížeč si pamatuje poslední zvolenou kategorii. Pokud v archivu chybí, zobrazí všechny kategorie.

Volba **Bez časových značek** zobrazí trasy bez časů ve vzorcích, včetně souborů s datem uvedeným jen v názvu. Původní archiv lze používat zároveň s novými kategoriemi. Uložené úpravy odkazují na cestu zdrojového souboru v archivu. Přesun zdrojových souborů tyto odkazy nepřepisuje.

### Export 0.2.4
Video export waits for the currently displayed map during recording (MapLibre sources permitted for export only). While tiles load, the ride time and recording pause; a persistent map problem cancels the recording. No map tiles are prefetched beyond normal map-engine requests. Google 3D restrictions are unchanged.

If Android ignores the file name of a browser-generated download, choose **Download via HA** (administrator, up to 256 MB). The optional action uploads the already generated export only to your own Home Assistant; an authenticated HTTP attachment supplies the original file name and type. Temporary storage is outside the ride archive, limited to two files and expires after five minutes. The download link is signed for 60 seconds. Normal browser download, retry, Save as and share remain available as supported by the browser. Actual filename handling in Android HA must still be verified.
