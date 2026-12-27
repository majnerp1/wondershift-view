# Ověření View 0.2.4
- 11/11 sad JavaScript testů prošlo, včetně simulovaného zpomalení mapy za běhu, pauzy enkodéru, obnovení bez skoku na časové ose, zrušení při výpadku, ověření obou Google 3D API a zákazu exportu.
- 26/28 Python testů prošlo. Dva původní binární FIT testy nemohly proběhnout (chybí fitdecode). Aiohttp testy skutečné HTTP odpovědi v testovacím serveru: MIME, Content-Disposition, izolace vlastníků, kontrola správce, limit velikosti/počtu, expirace a odmítnutí špatných přípon. HA autentizace ve zkoušce simulována.
- Python compileall prošel.
- Skutečný Home Assistant, Android WebView, dostupnost fetchWithAuth a skutečné chování enkodérů nutno ověřit v instalaci. Při pomalé síti může samotný export trvat déle než výsledné video; žádné předstihové stahování map.
