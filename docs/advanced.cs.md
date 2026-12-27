# Podrobná konfigurace a archiv

[← Přehled v češtině](../README.cs.md) · [Historie verzí](../CHANGELOG.md)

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
4. Při vydávání na GitHub nahraj obsah ZIPu do stávajících cest, potvrď změny a zveřejni Release s tagem odpovídajícím verzi v manifestu, například `v0.2.6`.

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

### Stažení videa a souborů
Video export waits for the currently displayed map during recording (MapLibre sources permitted for export only). While tiles load, the ride time and recording pause; a persistent map problem cancels the recording. No map tiles are prefetched beyond normal map-engine requests. Google 3D restrictions are unchanged.

If Android ignores the file name of a browser-generated download, choose **Download via HA** (administrator, up to 256 MB). The optional action uploads the already generated export only to your own Home Assistant; an authenticated HTTP attachment supplies the original file name and type. Temporary storage is outside the ride archive, limited to two files and expires after five minutes. The download link is signed for 60 seconds. Normal browser download, retry, Save as and share remain available as supported by the browser. Actual filename handling in Android HA must still be verified.
