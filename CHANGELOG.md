# WonderShift View – Changelog

Release history / Historie verzí. Source diffs remain in Git. Historical test results describe their original environments, not current validation.

## 0.2.12 — Google 2D
- Samostatný typ Google 2D (silniční, terénní, satelitní dle účtu), klíč s Map Tiles API, automatická session a atribuce aktuálního výřezu; test tokenu a atribuce. CZ/EN, zákaz obrazového exportu, žádný offline cache ani prefetch.
- Google 2D in the ride list and Analysis; existing Google 3D renderer and other map sources remain unchanged.

## 0.2.11 — přenosný archiv a doladění View / portable archive and View layout
- Kniha jízd: společný pružný řádek mapového podkladu a Info jako v Analýze, barvy tras beze změny.
- Propojené záznamy: jeden rozbalovací přehled s počtem aktivních doplňků, zalamováním cest a původním editorem pouze pro správce (CZ/EN).
- Vazby a profily: samostatné soubory v kořeni archivu, ověřená atomická migrace, existující NAS má přednost, konflikt uschován v oddělené neaktivní záloze HA. Mapy a obnovitelný index v HA beze změny; zdroje, časování, originály a autorizace beze změny.
- Ride list shares the Analysis map control layout; a single linked-records disclosure includes count and existing controls. Links and vehicle profiles migrate to separate portable JSON files, preserving source and matching logic.

## 0.2.10 — kompaktní Analýza / compact Analysis
- Oprava skutečného mobilního přetékání ovladačů mapy z 0.2.9: zúžený grid, barvy blízko názvu podkladu, při úzké šířce zalomení; select i Info uvnitř šířky mapy.
- Dva řádky Replay: Přehrát a dlouhý posuvník s časem nad ním, režim/délka a 3D Replay ve druhém řádku (zalomení podle šířky). Čas v malé světle oranžové bublině.
- Jedna společná kompaktní oranžová bublina hodnot pod ovládáním, pevné buňky; černý text. Grafy mají stejně širokou bublinu s pevnými začátky X/Y a černým textem; pohybuje se pouze čára kurzoru.
- Pouze UI, beze změny zdrojů, hodnot, časování, archivace, exportních licencí a 3D logiky.
- 12/12 JS sad prošlo (pevná geometrie při seek/chybějícím vzorku, umístění času/3D, životní cyklus); 27/29 Python (fitdecode chybí). Test skutečného Chromium rozšířen o šířky 280–680 px, nelze spustit kvůli chybějícímu binárnímu prohlížeči. HA Android prakticky ověřit.
- EN: bounded map controls, compact two-row Replay, shared orange telemetry panel and fixed black-text X/Y badges; data and 3D logic unchanged.

## 0.2.9 — vzhled Analýzy / Analysis UI
- Nad mapou volba Trasa: původní modrá, červená, zelená; lokální preference, podklad se vejde do mobilní šířky. Barva platí i v obrazových exportech, nikoli v 3D, značkách, knize jízd či datových exportech. Při přepnutí se mapa obnoví, čas Replay zůstane.
- Sbalená sekce Export; Osa X pod výběrem parametrů uvnitř rozbalovací sekce. 3D Replay samostatně.
- Stabilní buňky hodnot pod mapou, tabulární číslice, žádné přeskakování textu při pomlčce, CAN/GPS nebo změně hodnot. Oranžový kurzor zobrazuje X (min/km) a Y (vzorek podle dosavadní tolerance, bez vzorku pomlčka) v pásu nad grafem; export a resize stejná geometrie.
- Pouze prezentace, žádný nový výběr zdroje, změna dat, časování, archivace ani 3D logiky. README zachovává modrou ikonu z aktuálního main.
- Testy: 12/12 JS sad (nově barvy, stabilní buňky, kurzor, okraje); 27/29 Python (2 FIT blokuje chybějící fitdecode). Chromium nelze spustit (chybí binární soubor), HA Android a obrazové exporty prakticky ověřit.
- EN: route color preference, collapsed export and nested axis settings, stable replay values, orange X/Y cursor badges; data and 3D logic unchanged.

## 0.2.8 — grafy / charts
- Oprava potenciálního oříznutí grafů na mobilu: číselná geometrie SVG, přizpůsobení šířce, krajní hodnoty osy, shodná geometrie pro export PDF/JPG.
- Společná volba osy X Čas / Vzdálenost, lokální preference; zdroj vzdálenosti je stávající distance_source (ODO z CAN, jinak GPS); GPS osa používá původní kumulativní GPS z Replay. Bez vzdálenosti čas. Kliknutí a kurzor stále používají původní čas; zastávka má stejnou souřadnici X, kliknutí volí její konec.
- 3D Replay a jeho Mini grafy (60 s) funkčně beze změny. Archiv, mapy, 2D režimy rychlosti přehrávání beze změny.
- Testy: 12/12 JS sad; 27/29 Python (fitdecode chybí). Test skutečného Chromium připraven, ale binární prohlížeč chybí. Reálné HA Android a export ověřit.
- EN: complete responsive charts, time/distance axis, uses existing ODO/GPS source, synchronized seek and cursor, shared SVG export layout; no 3D Mini behavior changes.

## 0.2.7 — poznámky, LAP a mapové zdroje / notes and map sources
- Editace existující poznámky bez změny identity, originálu či LAP; společný chronologický seznam a jeden ovál na mapě pro jednoznačně spárovaný LAP. Zachovány samostatné značky a filtry.
- Vnořené nastavení motocyklu, kompaktnější atribuce bez zmenšení loga; mobilní rozvržení.
- Vlastní mapy: explicitní volba exportu, volitelný maxNativeZoom, příklady a odkazy bez automatické instalace; Google 3D zákaz obrazového exportu zachován.
- 3D video zachovává logo, pokud jej lze načíst; jinak je export odmítnut. KML zůstává vlastními daty.
- Testy: 12/12 JS, 27/29 Python (2 blokuje chybějící fitdecode). Reálné HA/Android, FIT, CORS a video zbývá ověřit.
- EN: edit notes in place, pair LAP and note by original identity, preserve marker filters; nested profile layout, compact attribution, custom map export opt-in, native tile zoom and examples.

## 0.2.6 — Documentation / Dokumentace
- English and Czech project overview, installation, usage and export guide.
- Unified changelog; archived individual patch files removed from the distribution.
- No functional changes; integration manifest version updated.
- Validation: 12/12 JavaScript suites passed; 26/28 Python tests passed, with two FIT tests blocked by missing fitdecode in the test environment. Live HA testing not performed for this documentation release.

## 0.2.5
- Stability only: HA entity and profile refreshes no longer interrupt 2D playback or close the 3D replay overlay for the same ride. Identical state updates do not rebuild the detail card.
- Real changes are applied after replay ends/closes; selecting another valid ride still closes replay. Delayed map settings and asynchronous opening are guarded.
- No map, marker, export or archive behavior changes; real HA Android verification remains necessary.

## 0.2.4
- Video export on allowed MapLibre sources waits for the current viewport throughout the run. The ride clock and encoder pause when tiles are missing, then resume; persistent failures cancel rather than save incomplete video.
- Standardized export names: local date/time, export type, correct extension and counter.
- Retry normal download, optional Save as and native share; optional administrator-only download via own Home Assistant using a short-lived signed HTTP attachment path. Temporary files (max 256 MB each, two slots, max five minutes) are outside the archive.
- No speculative tile prefetch, no offline map cache, no external storage. Google imagery export remains disabled. Earth Studio KML remains own data only.
- New synthetic slow-map/recorder tests and real aiohttp attachment tests; real HA Android, map providers and video codecs still need practical validation.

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


## Historical release and test records / Původní záznamy vydání a testů

### TEST_0_2_5

#### Ověření View 0.2.5
- 12/12 sad JavaScript testů prošlo. Nové ověření životního cyklu: stejné hodnoty v nové entitě, skutečné změny stejné jízdy při 2D/3D, dočasná nedostupnost, výběr jiné jízdy, odložené změny a odpověď nastavení, přepnutí jízdy během načítání 3D.
- Python: 26/28; dva dosavadní FIT testy blokovala chybějící knihovna fitdecode. Compileall prošel.
- Skutečný Home Assistant a Android WebView musí být ještě prakticky ověřeny.

### TEST_0_2_4

#### Ověření View 0.2.4
- 11/11 sad JavaScript testů prošlo, včetně simulovaného zpomalení mapy za běhu, pauzy enkodéru, obnovení bez skoku na časové ose, zrušení při výpadku, ověření obou Google 3D API a zákazu exportu.
- 26/28 Python testů prošlo. Dva původní binární FIT testy nemohly proběhnout (chybí fitdecode). Aiohttp testy skutečné HTTP odpovědi v testovacím serveru: MIME, Content-Disposition, izolace vlastníků, kontrola správce, limit velikosti/počtu, expirace a odmítnutí špatných přípon. HA autentizace ve zkoušce simulována.
- Python compileall prošel.
- Skutečný Home Assistant, Android WebView, dostupnost fetchWithAuth a skutečné chování enkodérů nutno ověřit v instalaci. Při pomalé síti může samotný export trvat déle než výsledné video; žádné předstihové stahování map.

### TEST_0_2_3

#### Ověření View 0.2.3
- 11/11 sad JS testů (Node 24): dosavadní regrese, prostorový průlet, přeskočení zastávek a GPS mezer, export textu značky a přípon/MIME.
- 24/26 Python testů prošlo, 2 binární FIT testy blokovala chybějící knihovna fitdecode. Ruční/automatický/vzdálený LAP ověřen simulovanými dekódovanými zprávami; reálný FIT nebyl ověřen.
- Test zděděných propojení obou úseků, časové oříznutí, poznámka v odpovídajícím úseku, Undo a byte-for-byte nezměněný originál.
- Živý HA, Android WebView, dostupnost sdílení a skutečná plynulost videa vyžadují provozní test. Čekání na viditelnou mapu není offline cache a nezaručuje dostupnost dalších dlaždic.

### TEST_0_2_2

#### Ověření View 0.2.2
- 11/11 sad frontendových testů prošlo (Node 24). Nové testy: společná odkazová čára a barevné body, zachování Mini bez dat v aktuální jízdě a přepočet rychlosti pro cílovou délku.
- 23/25 Python testů prošlo; dva FIT testy nemohly proběhnout kvůli chybějícímu fitdecode, stejně jako v 0.2.1. Backend není změněn.
- Živý Home Assistant, Android WebView, WebGL a video enkodér nejsou v tomto prostředí ověřeny.
- Zatím odloženo: dědění FIT propojení při rozdělení, prostorově lineární režim, přednačítání map, LAP/NOTE a případné řešení názvu staženého souboru v HA Android. Originální archiv ani Google exportní omezení se nemění.

### TEST_0_2_1

#### Ověření View 0.2.1
- 11 frontendových testovacích sad prošlo (stávající regresní a nové testy exportu): preference MP4, fallback na WebM, explicitní volba, formát souboru podle MIME, opakované názvy, export KML s oddělenými trasami a vybranými značkami/časy, přímý odkaz na Studio a blokování záznamu Google 3D. MediaRecorder a mapy v UI testu jsou náhrady.
- Python backend beze změny proti 0.2.0. Z 25 testů 23 prošlo; 2 binární FIT testy nemohly proběhnout kvůli nedostupnému fitdecode (v 0.2.0 s touto závislostí prošly).
- Živý encoder prohlížeče nebylo možné ověřit: Chromium v tomto prostředí nemá dostupnou binárku. Platný video soubor z reálného WebGL, praktický import KML do Earth Studio a HA je nutné ověřit.

### TEST_0_1_59

#### Ověření 0.1.59
- 25 Python testů: PASS; 10 Node testovacích souborů: PASS; kontrola syntaxe změněných modulů: PASS.
- Backend Python beze změny. Uživatelská hlášení a známé chyby párování, hlavičky reportu, přepínače a popisky.
- Skutečný Home Assistant, Android a vizuální audit obou jazyků je nutné ověřit v provozu. Surová diagnostika a některé dynamické, uživatelské či dodavatelské popisky mohou zůstat v původním jazyce.

### TEST_0_1_58

#### Ověření 0.1.58

- 25 Python testů a 10 Node testovacích souborů: OK.
- Reálný záznam Control z 25. 12. 2026 (16:15) + oba FIT soubory: načtení bez chyby.
- Řez 16:22:59: druhá část 50,24 km, 2746 s, 81 z 81 původních parametrů (GeoJSON).
- Staré propojení originálu a nově zkrácené jízdy: validace projde. Propojení s odpovídajícím FIT při volbě jeho GPS vrací 89 parametrů, tep 73–96 bpm, 1333 vzorků tepu. Značka náklonu zachována. Dopolední FIT pro odpolední jízdu správně zamítnut pro časový nesoulad.
- Návrat úpravy obnoví původní propojení; kontrolní SHA256 kopírovaných vstupů stejné před a po provedení testu.
- Testy běžely mimo živý Home Assistant. Instalaci a vizuální výsledek na skutečném dashboardu je potřeba ověřit.

### TEST_0_1_57

#### Ověření 0.1.57
- Deset JS testovacích souborů včetně nového testu konfigurace Map Card prošlo.
- Kontrola registrace statických souborů prošla.
- Test ověřuje předávanou konfiguraci, nikoliv skutečné chování třetí strany Map Card v HA. Ověřit kliknutím na trasu po instalaci.

### TEST_0_1_56

#### Ověření 0.1.56
- Nový regresní test registrace všech lokálních JS modulů a jejich importů v HA prošel.
- Všech devět dosavadních JS testovacích souborů prošlo.
- Python syntaxe integrace ověřena.
- Skutečný běh HA není v tomto prostředí dostupný; ověření po instalaci a restartu.
- Změna pouze v registraci dvou souborů a číslech verze (obnovení cache).

### TEST_0_1_55

#### Ověření View 0.1.55

Všech 9 JS testovacích souborů prošlo (Node 24).
Rozšířený replay-ui.test.mjs:
- Mini 4 % a ohraničení 3 %, menší rozměr plátna, zachování uložených voleb.
- MapLibre značky mají na širokém monitoru stále 36 CSS px.
- Google starší coordinates i novější path, drawsOccludedSegments, CLAMP_TO_GROUND,
  první dokončení scény, výměna mapy uprostřed jízdy, přesný čas, GPS mezery.
- Regrese kamery, značek, exportu a zákazu exportu Google.
Testy používají DOM/API doubles; skutečný Google Maps a HA na zařízení uživatele
nebyly spuštěny. Backend se nezměnil (kromě čísla verze manifestu); Python
testy v této verzi nebyly znovu spouštěny. Viz výsledky 0.1.54.

### TEST_0_1_54

#### Ověření View 0.1.54
- Všech 9 JS testovacích souborů prošlo (Node 24): včetně nových testů rozmístění blízkých bodů, stejného odstupu, rezervace Start/Cíl, okrajů, skupin, přirozených stupnic a vykreslení SVG popisků a zachování délky Replay.
- Simulované rozhraní Leaflet ověřuje přesné kotvení odkazů, posun ikon, tooltipy, přepočet po zoomu a odstranění vrstev; MapLibre/Google testy používají DOM/API doubles. Tiskový test ověřuje hodnoty a legendu při přeplnění.
- Z Python testů prošlo 21 z 23; testy FIT a párování FIT nelze spustit do konce kvůli chybějícímu modulu fitdecode. Backend je beze změny kromě verze manifestu.
- Reálný prohlížeč Home Assistant, Map Card a mapové služby nebyly v tomto prostředí spuštěny. Po instalaci ověřit 2D trasy s více extrémy, zoom, přepnutí hodnot, JPG/PDF, 3D MapLibre a skupiny v CZ/EN. Google zachovává dřívější režim značek.

### RELEASE_0.2.3

#### WonderShift View 0.2.3
- Split rides inherit time-aligned linked records within their segment time ranges; original links are preserved.
- Distance-based 2D and 3D playback and allowed video export (1/2/5 minutes).
- Manual FIT LAP detection and non-destructive point notes, with map and track export support.
- Wait for the visible MapLibre starting scene before encoding; no offline tile prefetch, Google export restrictions unchanged.
- Intended filename feedback and optional native file sharing where supported; Android WebView may still rename downloads.
- Real FIT manual LAP, Android HA, and live video export require practical verification.

### RELEASE_0.2.2

#### WonderShift View 0.2.2
- Faster 2D and 3D replay: up to 240× and a target duration of 1, 2 or 5 minutes (selected video range).
- Unavailable Mini parameters are hidden, while preferences are retained.
- Nearby map callouts share a neutral leader and retain their individual colored anchor points (non-Google maps); 2D values are enabled by default for new preferences.
- Added a bilingual explanation of non-destructive archive editing.
- Google 3D rendering and video export restrictions remain unchanged.
- 11/11 frontend test suites passed; 23/25 Python tests passed, with 2 blocked by missing fitdecode. Real HA/browser testing remains necessary.

### RELEASE_0.2.0

#### WonderShift View 0.2.0

- Přeznačení 0.1.59; provozní logika a data beze změny.
- 25 Python testů a 10 Node testovacích sad prošlo. Živý HA neověřen.


## Dokumentační revize r2 — 29.12.2026
- Historická rešerše, rozlišení platných/překonaných rozhodnutí a cílené komentáře. Bez změny logiky ani verze aplikace. Podrobnosti v ARCHITEKTURA.md.


## Dokumentační revize r3 — 29.12.2026
- Uzavření cílené historické rešerše; poslední doložené podklady a nedohledané hodnoty transparentně v ARCHITEKTURA.md. Pouze dokumentace a komentáře, verze runtime beze změny.
