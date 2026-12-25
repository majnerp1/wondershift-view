# Ověření View 0.2.1
- 11 frontendových testovacích sad prošlo (stávající regresní a nové testy exportu): preference MP4, fallback na WebM, explicitní volba, formát souboru podle MIME, opakované názvy, export KML s oddělenými trasami a vybranými značkami/časy, přímý odkaz na Studio a blokování záznamu Google 3D. MediaRecorder a mapy v UI testu jsou náhrady.
- Python backend beze změny proti 0.2.0. Z 25 testů 23 prošlo; 2 binární FIT testy nemohly proběhnout kvůli nedostupnému fitdecode (v 0.2.0 s touto závislostí prošly).
- Živý encoder prohlížeče nebylo možné ověřit: Chromium v tomto prostředí nemá dostupnou binárku. Platný video soubor z reálného WebGL, praktický import KML do Earth Studio a HA je nutné ověřit.
