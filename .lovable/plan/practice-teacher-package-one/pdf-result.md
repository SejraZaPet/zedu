# Doplnění balíčku 1 – PDF a tisk (6. 12. 2026)

## Změněno
- Docházka: Export PDF a Tisk s výběrem od–do. A4 na šířku; 14 dní × nejvýše 12 žáků na stranu; příjmení první a české řazení. P/N/O/–, legenda, součty žáka a třídy za celé období, škola/třída/třídní/období/čas Praha, čísla stran. Bez fotografií a hodnocení zaměstnavatele.
- Delší období se čte po 31 dnech přes existující autorizovaný RPC, bez změn DB/RLS. Existující limit přehledů 366 dnů zachován. Neplánované a nezapsané dny se nepovažují za přítomnost.
- Zaměstnavatelé: obor exportu, Export PDF/Tisk, všechny odpovídající stránky seznamu dle aktuálního hledání a spolupráce; název, aktivní kontakty, stav, počet jedinečných aktuálně přiřazených žáků vybraného oboru; žádná jména žáků v dokumentu. Export znovu kontroluje dostupné obory přes existující oprávnění.
- Použit existující html-to-pdf a practice-reports, společný tiskový náhled. Sdílený PDF helper nyní zachovává vypočtené styly při přesunu obsahu z iframe: bez této opravy mizely hranice tabulek a vznikaly jiné počty stran. Šířka iframe odpovídá orientaci.
- Součty oddělené od tiskového HTML; budoucí anonymní souhrny nejsou implementované.

## Ověřeno
- Skutečná přihlášená administrátorka, učitelský view-as (nikoli změna DB identity), prohlížeč 1280/390.
- Č3.A, 30. 11.–31. 12. 2026: skutečné stažení attendance.pdf, 6 stran, A4 landscape (842 × 595 bodů), 21 žáků. Otevřeny rasterizované první i poslední strany: čitelná diakritika, tabulka, součty, strana 6 z 6. Aktuální docházka je nezapsaná: pomlčky a nuly jsou skutečný výsledek, nikoli fiktivní P/N/O.
- Pracoviště Kuchař – číšník: skutečné stažení employers.pdf, 1 strana A4 landscape; Školní jídelna, Spolupracujeme, 1 žák, bez jmen; aktivní kontakty v této skutečné ukázce nejsou vyplněné (–). Otevřen PDF obrázek i tiskový náhled.
- Tisk v náhledu spuštěn kliknutím, bez chyby. Telefon šířka 390 bez přetečení stránky, široké A4 uvnitř náhledu se prohlíží posunem.
- 77/77 testů: nové součty, vyloučení neplánovaných dnů a dat mimo období, české řazení, deduplikace/obor/platnost přiřazení; regresní docházka/přehledy/role/omezený deník/izolace náhledu. Testy spuštěny s environment=node: výchozí jsdom nemá dostupný canvas.node; node běh bez chyb.
- Automatické sestavení OK; lint bez chyb, původní upozornění epoch ref zachováno.

## Neověřeno / beze změn
- Samostatné browser relace jen OV, kombinace a jen třídní v tomto doplnění neotevřeny; export používá stávající čtecí RPC a RLS, nikoli nové oprávnění. Zápisy do dat nebyly prováděny, případné REST mutace blokovány před odesláním.
- Fyzický tisk na tiskárně neověřen. Nenulové P/N/O ověřeny konkrétními testy, nikoli trvalým zápisem. Velké historické seznamy s mnoha kontakty neověřeny na živých datech.
- Neproveden deploy/publikace, žádné SQL, změny RLS, existujících dat ani AGENTS.md.
- Dřívější blokery spolupráce/bezpečného mazání a návrhy žák/pracoviště/A/B/E zůstávají beze změn.
- Poslední kontrola kreditů: 69,55, nad limitem 8.
