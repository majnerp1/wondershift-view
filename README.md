## Instalace přes Marketplace

Přidej repozitář https://github.com/majnerp1/wondershift-view přes Nastavení → Marketplace → Přidat z odkazu a nainstaluj integraci. Po restartu HA přidej WonderShift View v Zařízení a služby. Cesta k archivu je /media/wondershift/rides. Pro vlastní kartu a logo pokračuj krokem 5 níže.

## Sestavení balíčku 0.1.3

Instaluj vnitřní složku `custom_components/wondershift_view` podle návodu níže.

## WonderShift View 0.1.3

# WonderShift View 0.1.1

Vlastní integrace pro Home Assistant s knihou jízd a analýzou. Čte archiv Synology připojený přes SMB. Preferuje GeoJSON a u samostatného GPX načte základní trasu a časy. Výběr jízdy otevře Analýzu. Připravená mapa je v atributu `map_geojson` jediné entity a původní soubor se nemění.

## Nezávislý projekt

WonderShift View je nezávislý, nekomerční komunitní projekt pro Home Assistant. Projekt nemá žádné spojení s BMW AG ani BMW Motorrad a tyto společnosti jej neschvalují ani nesponzorují. Názvy produktů a výrobců jsou uvedeny pro popis kompatibility.

## Instalace do Home Assistantu

1. V **Nastavení → Systém → Úložiště** přidej síťové úložiště jako **Média**, se SMB sdílením `WonderWheel` a názvem `wonderwheel`. Pokud už je sdílení připojené, použij jeho stávající cestu. Očekávaná cesta ke složce jízd je `/media/wondershift/rides`. Přihlášení k SMB řeší Home Assistant.
2. Zkopíruj `custom_components/wondershift_view/` do `homeassistant/custom_components/` vedle stávajících integrací. Výsledkem je `homeassistant/custom_components/wondershift_view/manifest.json`. V kontejneru HA jde o `/config/custom_components/wondershift_view/`.
3. Restartuj Home Assistant. V **Nastavení → Zařízení a služby → Přidat integraci** vyhledej **WonderShift View** a zadej cestu k archivu.
4. Z HACS nainstaluj [Map Card od nathan-gs](https://github.com/nathan-gs/ha-map-card). HACS zde spravuje samotnou mapovou kartu.
5. Soubory `frontend/wondershift-view-card.js` a `frontend/wondershift-logo.png` zkopíruj do `homeassistant/www/`. Pokud složku `www` zakládáš nově, restartuj HA. V **Nastavení → Dashboardy → ⋮ → Zdroje** přidej `/local/wondershift-view-card.js` jako modul JavaScriptu. Nabídka zdrojů může vyžadovat pokročilý režim v uživatelském profilu.
6. V **Nastavení → Dashboardy** vytvoř prázdný dashboard **WonderShift View** s URL `wondershift-view`. Otevři jej, zapni úpravy a v nabídce **⋮ → Editor nezpracované konfigurace** vlož obsah `dashboard.yaml`. Ulož a obnov stránku. Pokud zvolíš jiné URL dashboardu, uprav obě navigační cesty v YAML.
7. V knize jízd vyber řádek. Analýza zobrazí dostupná data a návrat zachová filtr i pozici v seznamu. Pokud jsi entity v HA přejmenoval, uprav jejich ID v YAML. Karta přijímá volitelná pole `catalog`, `selected` a `refresh`.

## Archiv a mapa

- Index se sestaví při spuštění. Další aktualizaci spustí tlačítko **Obnovit archiv** nebo MQTT oznámení `wondershift/+/android/archive/last_ride`, pokud je v HA nastavená integrace MQTT. Oznámení funguje jako signál k prohledání archivu. Soubor se načte znovu až při změně velikosti nebo času souboru.
- SQLite `wonderwheel_rides.sqlite` je v konfigurační složce HA. Seznam zahrnuje kořen archivu i roční podsložky. Odpovídající GPX a GeoJSON stejné jízdy v jedné složce vytvoří jediný řádek.
- Kniha jízd filtruje podle místního času prohlížeče. Odometr má přednost, pokud rostl bez poklesu, oba krajní vzorky jsou do 30 s od začátku a konce a výsledek odpovídá alespoň základní kontrole pohybu. Jinak se použije GPS. Doba starších exportů je rozdíl časů prvního a posledního uloženého vzorku.
- Map Card dostává čáru trasy a standardní GeoJSON body pro start, cíl, zaznamenané zásahy ABS a nejvyšší absolutní náklon. Popisky bodů používají vlastnosti GeoJSON. Výstup se vytváří až při výběru jízdy. Pokud nejsou potřebná data v záznamu, příslušné body nebo grafy se nezobrazí.
- Výběr jízdy je společný pro dashboard v této instanci HA. Datum a filtr si pamatuje každá karta prohlížeče zvlášť.

## První nahrání na GitHub

Založ na GitHubu nový soukromý repozitář `wondershift-view`. Nech ho prázdný bez automatického README. Rozbal ZIP a otevři PowerShell ve složce `wondershift-view` vedle tohoto README. S nainstalovaným [Git for Windows](https://git-scm.com/install/windows) spusť:

```powershell
git init -b main
git add .
git status --short
git commit -m "První verze WonderShift View 0.1.1"
git remote add origin https://github.com/TVUJ_LOGIN/wondershift-view.git
git push -u origin main
```

Nahraď `TVUJ_LOGIN` svým účtem. Pokud se Git zeptá na identitu autora commitu, nastav `git config user.name "Tvoje jméno"` a `git config user.email "Tvůj e-mail"` a zopakuj commit. Při push se přihlas do GitHubu podle výzvy Git Credential Manageru. Po úspěšném push v prohlížeči uvidíš `custom_components/`, `frontend/`, dashboard a README. Do tohoto repozitáře patří zdrojové soubory integrace a dashboardu. Záznamy a přihlašovací údaje zůstávají v domácím prostředí.

[Oficiální návod GitHubu](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
