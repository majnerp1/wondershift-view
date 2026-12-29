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
