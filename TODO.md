# View — otevřené úkoly
- [ ] Ověřit 0.2.5/0.2.6 na reálném HA Android: dřívější pád/zavření 3D při návratu do analýzy, bez zásahu do markerů.
- [ ] Garmin Venu 2: reálný FIT s ručním LAP, automatickým LAP, tepem; poznámky ručně a dodatečně.
- [ ] MP4/WebM: skutečné kodeky a pomalé mapy; KML import v Earth Studio.
- [ ] Kontrolovat licence a atribuci použitých map, knihoven a ikon. Žádná licence projektu se nevolí bez souhlasu vlastníka.
- [ ] Doplňovat zdůvodnění z původních vláken, nedoložené hodnoty označit.
- [x] Funkční TODO View z 29.12.2026 implementováno v 0.2.7: úprava poznámek, LAP, hierarchie motocyklů, zdroje, zoom, atribuce, nápověda, veřejné příklady.
- [ ] Prakticky ověřit 0.2.7: portrét/landscape, více FIT, editace/zrušení a filtry, mapový export s logem, vlastní mapy a zoom.

- [x] 0.2.8: číselná geometrie grafu, společná zapamatovaná osa čas/vzdálenost, cursor/seek, export.
- [ ] Prakticky ověřit v HA Android (portrait/landscape): celý FIT (svislý parametr 8,87 km) / 286 min a motocykl ODO/GPS, otočení a výběr grafů, přepnutí osy, kurzor a kliknutí na cíl, PDF/JPG. 3D Replay beze změny.

- [x] 0.2.9: barevná trasa, sbalený export, osa X uvnitř parametrů, stabilní hodnoty Replay, oranžové X/Y u kurzoru.
- [ ] Prakticky ověřit 0.2.9 na HA Android v obou orientacích: mapová volba včetně zimní mapy, bez horizontálního přetečení; návrat k uložené barvě, PDF/JPG; sbalený export a výběr osy, chování pomlčky/CAN/GPS a čitelnost X/Y na krajích grafu, 3D beze změny.

- [x] 0.2.10: po mobilním testu zúžení mapových ovladačů, čas nad posuvníkem, 3D vedle režimu, jedna oranžová bublina s černým textem a pevné X/Y popisky.
- [ ] Ověřit HA Android: žádné horizontální přetečení na výšku ani při otočení, šířka posuvníku, stabilita bublin ve všech režimech a při mezerách, PDF/JPG, funkčnost 3D.

- [x] 0.2.11: společný layout podkladu a Info v Knize jízd; jeden panel propojených záznamů, počet a přehled; vazby a profily v samostatných NAS JSON včetně migrace, mapy v HA. Nové texty CZ/EN.
- [ ] Prakticky ověřit 0.2.11 v HA: záloha před aktualizací, migrace skutečných vazeb/profilů a restart, přístupová práva NAS, výpis jízd v obou orientacích, počet a dlouhé cesty, uživatel bez admin oprávnění a případ přenosu archivu. Ověřit FIT testy a skutečný Chromium (zde chyběl dekodér a binární soubor).

- [x] 0.2.12: Google 2D, session, výřezová atribuce, blok exportu, CZ/EN.
- [ ] Ověřit Google 2D na skutečném HA s omezeným klíčem, CORS/referrer, přepínání map, zoom/pan, 403, dlouhou relaci, atribuci a obě orientace. Google 3D nezměněno.
