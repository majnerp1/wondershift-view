# Ověření View 0.2.3
- 11/11 sad JS testů (Node 24): dosavadní regrese, prostorový průlet, přeskočení zastávek a GPS mezer, export textu značky a přípon/MIME.
- 24/26 Python testů prošlo, 2 binární FIT testy blokovala chybějící knihovna fitdecode. Ruční/automatický/vzdálený LAP ověřen simulovanými dekódovanými zprávami; reálný FIT nebyl ověřen.
- Test zděděných propojení obou úseků, časové oříznutí, poznámka v odpovídajícím úseku, Undo a byte-for-byte nezměněný originál.
- Živý HA, Android WebView, dostupnost sdílení a skutečná plynulost videa vyžadují provozní test. Čekání na viditelnou mapu není offline cache a nezaručuje dostupnost dalších dlaždic.
