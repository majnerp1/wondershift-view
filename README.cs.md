<p align="center">
  <img src="custom_components/wondershift_view/brand/icon.png" alt="WonderShift" width="200">
</p>

# WonderShift View

**Kniha jízd, analýza telemetrie a 3D přehrávání pro Home Assistant.**

[English](README.md) · [Historie verzí](CHANGELOG.md) · [Vydání](https://github.com/majnerp1/wondershift-view/releases) · [Hlášení chyb](https://github.com/majnerp1/wondershift-view/issues)

WonderShift View vznikl pro motocyklové záznamy systému WonderShift. Stejně dobře jej lze samostatně použít pro vlastní archiv GPX, GeoJSON a FIT, například z cyklistiky nebo pěších výletů. Pro práci s archivem nepotřebuješ hardware WonderShift ani účet Garmin.

## Co View umí

| Kniha jízd | Analýza | 3D Replay |
| --- | --- | --- |
| Přehled, statistiky, filtry období, kategorie, vozidla, vzdálenosti či doby. Více tras na jedné mapě. | Trasa, výška, rychlost, náklon, otáčky, teploty, tep a další dostupná telemetrie. Časové grafy a značky extrémů. | Sledování jízdy nebo filmový průlet, náklon kamery, zoom, rychlost, značky a konfigurovatelná Mini okna. |

- Propojení časově se překrývajících záznamů, třeba Control a Garmin FIT, s volbou zdrojů polohy, výšky a rychlosti.
- Rozdělení a spojování úseků, vlastní poznámky u bodů a explicitně ruční FIT LAP jako připomínka.
- Zrychlené přehrávání, cílová délka průletu nebo režim podle vzdálenosti, který přeskočí zastávky.
- Vlastní mapové podklady, profily motocyklů, zapamatování nastavení zobrazení a české či anglické rozhraní.
- Export vlastních dat, tiskových map a videa z povolených podkladů.

View ukazuje skutečně dostupné údaje ze záznamů. Chybějící hodnoty si nevymýšlí.

## Jak spolu jednotlivé části souvisejí

```mermaid
flowchart LR
  B["WonderShift Bridge<br/>CAN telemetrie"] --> C["WonderShift Control<br/>Android"]
  C --> A["Vlastní archiv<br/>NAS / lokální složka"]
  F["GPX / GeoJSON / FIT<br/>jiná zařízení"] --> A
  A --> V["WonderShift View<br/>Home Assistant"]
  V --> J["Kniha · Analýza · Replay · Export"]
  B -. volitelné MQTT .-> H["Živé entity HA"]
  C -. volitelné MQTT .-> H
  H --> V
```

Bridge a Control jsou volitelné. Online část využívá jejich MQTT Discovery entity, pokud jsou dostupné. View není ovladač CAN ani aplikace pro pořizování záznamu.

## Formáty

| Formát | Obsah |
| --- | --- |
| GPX / GPX.GZ | Trasa, čas, výška a podporovaná rozšíření, pokud jsou zaznamenaná |
| GeoJSON / GeoJSON.GZ | Trasa, čas a zaznamenaná telemetrie z Control nebo kompatibilních souborů |
| FIT / FIT.GZ | Časované aktivity a číselné sportovní parametry, například tep |

Trasu bez časových údajů lze zobrazit, ale nelze ji časově přehrávat. Libovolný JSON, RAW CAN log ani všechny wellness soubory Garmin nejsou zaručeně podporované. Garmin aktivitu exportuj do FIT a ulož do archivu. View se nepřihlašuje do Garmin Connect.

## Instalace

1. Zpřístupni v Home Assistantu archiv jízd, například připojením NAS jako úložiště médií do `/media/WonderShift`.
2. V HACS přidej [repozitář WonderShift View](https://github.com/majnerp1/wondershift-view) jako vlastní repozitář kategorie **Integrace** a nainstaluj jej. Při ruční instalaci zkopíruj celou složku `custom_components/wondershift_view/` do `config/custom_components/` v HA.
3. Restartuj HA. V **Nastavení → Zařízení a služby → Přidat integraci** vyber **WonderShift View** a zadej skutečnou absolutní cestu k archivu z pohledu HA.
4. Pro interaktivní 2D mapy nainstaluj přes HACS [Map Card](https://github.com/nathan-gs/ha-map-card) a obnov prohlížeč.
5. Přidej kartu WonderShift View, případně použij ukázkový [dashboard.yaml](dashboard.yaml). Pro ukázku nastav URL dashboardu `wondershift-view`, nebo uprav navigační cesty.

Frontend je součástí integrace; HA instaluje deklarovanou závislost pro FIT. 3D vyžaduje WebGL a internetové připojení k mapovým službám.

### Minimální dashboard

```yaml
title: WonderShift View
views:
  - title: Kniha jízd
    path: jizdy
    cards:
      - type: custom:wondershift-view-card
        mode: book
        detail_path: /wondershift-view/analyza
  - title: Analýza
    path: analyza
    subview: true
    cards:
      - type: custom:wondershift-view-card
        mode: detail
        book_path: /wondershift-view/jizdy
```

Pro online entity jsou připraveny volitelné ukázky [dashboard-auto.yaml](dashboard-auto.yaml), [dashboard-hybrid.yaml](dashboard-hybrid.yaml) a [dashboard-sections.yaml](dashboard-sections.yaml). Další postupy obsahuje [podrobný návod](docs/advanced.cs.md).

## Archiv je zdroj, View je nadstavba

```text
/media/WonderShift/
  Moto/2026/jizda.geojson.gz
  Moto/2026/aktivita.fit
  Kolo/2026/vylet.gpx
  Pesky/2026/prochazka.fit
```

SQLite index `wondershift_rides.sqlite` v HA lze obnovit z archivu. Originály se nemění. V kořeni archivu jsou čtyři samostatné soubory: `wondershift-edits.json` (virtuální úpravy), `wondershift-notes.json` (poznámky), `wondershift-links.json` (propojené záznamy, časové posuny a volby zdrojů) a `wondershift-vehicles.json` (profily, historie přiřazení a ruční přiřazení jízd). Prázdné soubory vzniknou až při prvním zápisu. Definice map a konfigurace integrace zůstávají v HA, lokální preference zobrazení v prohlížeči.

Při aktualizaci na 0.2.11 se původní vazby a profily automaticky přenesou. Zápis na NAS je atomický a ověřený opětovným přečtením před odstraněním starých hodnot z aktivního nastavení HA. Existující data archivu mají přednost; rozdílné staré hodnoty zůstanou v neaktivní záloze HA `wondershift_view.metadata_migration_backup`. Při chybě čtení či migrace HA opakuje inicializaci místo nahrazení dat prázdnými. Před aktualizací zálohuj celý archiv i konfiguraci HA; migrace a úpravy vyžadují právo zápisu. Do archivu má zapisovat jediná instance HA. Při návratu ke starší verzi obnov společně zálohu archivu a HA před aktualizací; starší View nové soubory neumí číst.

Rozhraní podporuje češtinu a angličtinu (pro ostatní jazyky HA anglická varianta). Další jazyky vyžadují doplnit překlady frontendu i integrační soubory překladů HA; rozhraní zatím nemá jeden univerzální katalog překladů.

**Trvalé smazání jízdy řeš na úrovni souborů archivu a následnou obnovou indexu.** Pozor na související soubory a propojené záznamy. Přemístění originálu může narušit odkazy virtuálních úprav. Běžné prohlížení původní záznamy nemění; ručně potvrzená Live rekonstrukce může vytvořit nový soubor a nabízí samostatně potvrzovaný úklid.

## Grafy analýzy

V Analýze lze nad mapou přepnout barvu trasy (modrá, červená, zelená); prohlížeč volbu pamatuje a stejná barva je v JPG/PDF mapy. Při změně barvy se mapa znovu vykreslí, čas Replay se zachová. Volby barvy jsou hned vedle názvu podkladu a na úzkém panelu se zalomí. Čas přehrávání je nad posuvníkem, tlačítko 3D Replay vedle volby režimu. Údaje pod mapou mají pevné buňky v jedné světle oranžové bublině s černým textem. Exportní volby rozbalíš v sekci **Export**.

V sekci **Vybrat parametry grafů** pod seznamem parametrů vyber **Osa X → Čas / Vzdálenost**. Volba je společná a prohlížeč si ji pamatuje. Graf respektuje stávající zdroj délky jízdy: odometr z CAN (ODO), jinak GPS. Pro GPS se používá dosavadní kumulativní délka Replay podle segmentů (filtr drobných posunů), proto se může mírně lišit od délky v archivu. FIT vzdálenost zůstává samostatným parametrem, nemění prioritu zdrojů. Bez měřitelné vzdálenosti zůstane čas. Kliknutí v grafu posune přehrávání, oranžový kurzor odpovídá poloze; nad grafem zobrazuje aktuální X a Y ve dvou pevných sloupcích (bez vzorku pomlčku), během přehrávání se posouvá pouze svislá čára; při zastávce může více časů ležet na stejné vzdálenosti (kliknutí volí konec zastávky, krajní body začátek/cíl). Pořízená data a Mini grafy 3D Replay se nemění. Statický výškový profil bez času zůstává podle vzdálenosti.

## Mapy a export

Vlastní mapové zdroje mohou být XYZ, WMTS nebo WMS s atribucí. 3D používá MapLibre s terénem nebo volitelně Google Maps 3D s vlastním omezeným API klíčem. Mapové služby mají vlastní licenční a provozní podmínky.

| Výstup | Co obsahuje |
| --- | --- |
| GPX a GeoJSON | Vlastní trasu a podporované vlastnosti |
| JPG, PDF a mapa A4 | Trasování, povolený podklad, značky a příslušné volby grafů |
| MP4 / WebM | 3D průlet z povoleného podkladu, zvolený rozsah, nastavení kamery a Mini; bez zvuku, kodek závisí na prohlížeči |
| KML pro Earth Studio | Vlastní segmenty, start/cíl, vybrané značky a poznámky s polohou; časy v popisech |

**Google 2D (od 0.2.12):** v editoru Mapové zdroje přidej typ Google 2D, název, typ mapy (silniční, terénní, satelitní) a vlastní klíč s povoleným Map Tiles API. Lze použít stejný klíč jako pro Google 3D, pokud dovoluje i Maps JavaScript API a Map Tiles API a jsou správně nastavená omezení webové domény. Test podkladu ověří token a atribuci aktuálního testovacího výřezu. Token se obnovuje automaticky v paměti, nikoli do YAML. Google 2D je pouze v Knize jízd a Analýze (nikoli v 3D Replay); po posunu mapy se použije atribuce z viewport API. Exportuje se jen vlastní trasa/schéma bez Google obrazu. Dostupnost satelitu závisí na účtu (nové a změněné projekty EHP mohou dostat HTTP 403). Podmínky: https://developers.google.com/maps/documentation/tile/policies.

**Obrazový export Google 3D zůstává zakázaný**. Vlastní mapové vrstvy mají export ve výchozím stavu vypnutý. Zaškrtnutím potvrzuješ oprávnění poskytovatele; technická omezení (CORS, nedostupné dlaždice či logo) nelze obejít. Video čeká na aktuální výřez mapy, neprovádí hromadné stahování dlaždic předem.

KML ručně načti do [Google Earth Studio](https://earth.google.com/studio/) jako překryvnou vrstvu ([návod](https://earth.google.com/studio/docs/advanced-features/overlays-and-kmls/)) a kameru vytvoř přímo ve Studiu v souladu s jeho podmínkami. KML není nativní projekt Studia: neobsahuje mapové snímky, klíče, grafiku Mini, grafy, úplný průběh telemetrie ani animaci kamery View.

Export se stahuje prohlížečem. Podle jeho možností lze také použít sdílení či Uložit jako. Správce může využít volitelné dočasné stažení přes vlastní HA.

## Projekt a podpora

Nezávislý DIY projekt, nikoli oficiální produkt BMW, Garmin nebo Google. Vývoj a praktické testování pokračují; kompatibilita prohlížečů, WebGL, FIT zařízení a mapových služeb se může lišit. Nejde o bezpečnostně kritické měření. [Upozornění k použití](UPOZORNENI.md).

Při hlášení chyby uveď verzi View, HA, zařízení/prohlížeč, postup a případně anonymizovaný vzorek. Nezveřejňuj API klíče, VIN, polohu bydliště ani osobní zdravotní údaje.

Všechny změny najdeš v jediném [CHANGELOG.md](CHANGELOG.md). Po aktualizaci restartuj HA a obnov prohlížeč.

### Poznámky a podklady (0.2.7)
Ruční LAP je zobrazen chronologicky s časem, číslem segmentu/bodu a přidruženou poznámkou. Správce může značku a text upravit nebo odstranit; zdrojová jízda a LAP zůstávají nedotčeny. Samostatnou poznámku lze přidat k bodu. Nejednoznačné starší poznámky zůstávají oddělené.

V editoru Mapové zdroje je volitelný maxNativeZoom (1–30) – nativní úroveň dlaždic, nikoli limit přiblížení. Příklady a odkazy slouží jen k ruční konfiguraci. ČÚZK: doporučený zoom 20, služba uvádí úrovně 0–23; [metadata](https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer). [OSM pravidla dlaždic](https://operations.osmfoundation.org/policies/tiles/). Veřejná dostupnost nezaručuje oprávnění k exportu ani hromadnému stahování.
