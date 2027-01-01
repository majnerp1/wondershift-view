# AGENTS.md — WonderShift
Před každou změnou prostuduj README, ARCHITEKTURA, CHANGELOG, TODO a REGRESSION_TESTS. Platí také v novém vlákně AI.
- Zachovat fyzický CAN LISTEN ONLY, odladěné chování, identifikátory, protokoly, konfigurace a kompatibilitu. Funkční změna musí být samostatně schválená. Novou funkci stavět na již existující logice a prioritách; nevytvářet paralelní výběr zdroje nebo měnit původní chování bez výslovného souhlasu.
- Každá nová nebo funkčně upravená procedura, callback, typ, větev či časová konstanta: přímo u kódu český komentář vysvětlující účel, důvod, mechanismus, jednotky, okrajové případy, omezení, výkon a bezpečnost. Neznámý důvod čísla přiznat. Staré komentáře udržovat.
- Diagnostika nesmí přidávat periodickou režii bez důkazu potřeby. Rozlišovat pokusy a příjem, měření a odhad, SIM a skutečný CAN.
- Zachovat originální data a zálohy, nezveřejňovat hesla, VIN, polohu či klíče.
- README je uživatelský návod, CHANGELOG jediný průběžný seznam změn, DIFF_INDEX přehled skutečných rozdílů. Nepředpokládat dnešní verzi podle staré konverzace; ověř aktuální zdroj a main.
- Dokumentovat historická rozhodnutí s datem/verzí/testem. Nevyvozovat příčinu z pouhé existence konstanty.
- Dokumentační revize nemění funkční řádky, verzi ani build. Před vydáním ověř integritu ZIP, skutečné diffy a regresní testy; neprovedené zkoušky výslovně označ.

## Invarianty View
Originální archiv neměnit při čtení, úpravách ani exportu. Ruční Live rekonstrukce a úklid pouze s explicitním potvrzením. Google 3D obrazový export vždy blokovat; u uživatelských zdrojů vyžadovat explicitní potvrzení licence a zachovat atribuci i technické limity; nepřednačítat dlaždice. Zachovat původní čas telemetrie, segmenty a identitu. HA refresh nesmí svévolně rušit replay (0.2.5).
