# Balíček 1 – závěrečné hlášení 6. 12. 2026

## Změněno
- Etapa 1, commit a36a61a2: přepínač tříd nahoře s počtem čekajících týdnů za posledních 90 dnů, záložky Deník praxe / Docházka praxe podle práv. OV pouze Deník praxe, třídní obě s omezenými stavy/hodinami; kombinace sdílený vstup. Zaměstnavatelé přesunuti na /ucitel/zamestnavatele s přístupově řízenou dlaždicí. Starý hash/query odkaz přesměrován.
- Etapa 2, commit 5f2c0823: aktivovány pouze NOVÉ objekty docházky, migrace 0135–0137. P/N/O, týdenní navigace, souhrn, české řazení, potvrzené ukládání s read-back, školní izolace. Plán vychází z období, turnusů, výjimek, individuálního vyloučení a českých svátků. Bez praxe nikdy není automaticky P. OV čte pouze efektivní obor; zapisuje jen třídní vlastní třídy/vedení/admin. Demo/anon a technické preview účty vyloučeny. Docházka nemění třídní ani individuální nastavení.
- Etapa 3: ověření a dodatečné bezpečné načítání omezeného deníku přes nový autorizovaný roster docházky; legacy preview řádky se nepřebírají. Žádné známky, hodnocení zaměstnavatele, přílohy ani kontakty se tímto přehledem nenačítají.

## Ověřeno
- 117/117 regresních testů, automatické sestavení OK, ESLint bez chyb (1 upozornění na epoch ref), diff check.
- Skutečné databázové transakce vždy vrácené zpět: P → N → O, read-back a unikát, zákaz změny identity, neplatný stav, svátek/mimo období, preview účet. OV svého oboru čte a bez třídnictví nezapisuje; cizí obor nevidí. Jen třídní a OV+třídní zapisují pouze svou třídu. Bez práv, žák, demo/anon odmítnuti. Individuální sudý turnus a vyloučení testovány jen dočasnými vloženími v rollbacku. Porovnány všechny původní řádky období, předvoleb, výjimek a individuálních nastavení před/po docházce: stejné.
- Skutečný browser 1280×1800/390×844, administrátorka v náhledu teacher a school_admin: nová dlaždice, třídy Č1.A/Č2.A/Č3.A, obě záložky, 21 žáků Č3.A a české pořadí. Enter na záložce, obnovení a týdenní navigace, horizontální posun pouze tabulky. 0 pageerror, 0 přetečení stránky. Samostatní zaměstnavatelé a starý odkaz ověřeny.
- Klik docházky testovacího žáka 1. 12. připravil skutečný požadavek, který byl před odesláním zablokován: viditelná chyba, žádné falešné P. Nebyla simulována úspěšná odpověď. Automatické profilové zápisy také zablokovány.
- Konečná DB kontrola: practice_attendance 0 řádků, authenticated DELETE false, anon SELECT false. Žádné trvalé změny dat Tyny, žádná publikace/deploy, AGENTS.md ani existující tabulky/RLS nedotčeny.

## Neověřeno / zbývá
- Skutečné samostatné browser přihlášení jen OV, OV+třídní, jen třídní a bez práv: nebylo provedeno. Jejich skutečná práva ověřena RPC pod jednotlivými identitami v rollbacku. Admin view-as mění prezentaci, NE identitu ani oprávnění; není vydáváno za tyto účty. Pokračování vyžaduje povolené relace příslušných účtů, nikoli obcházení přihlášení.
- Úspěšné uložení z browseru záměrně neprovedeno kvůli zákazu trvalých dat; backend zápis/read-back ověřen v rollbacku.
- Návrh Claude vyžaduje přihlášení; obrazovky 4A/4B/4C/5 nebyly dostupné. Implementace odpovídá písemnému zadání, nikoli ověřené vizuální shodě.
- archived_at stačí pro aktuální stav a datum ukončení, nikoli důvod a historii obnovení. Návrh minimálních sloupců je pouze text v cooperation-proposal.md, nic se neaplikovalo. Trvalé mazání UI nenabízí; bezpečné povolení záznamu bez historie potřebuje atomickou serverovou kontrolu, návrh čeká na schválení.
- Nové vizuály žáka a pracoviště, A/B/E zůstávají samostatné navazující zadání. Stávající starší třídní autorizace kontrolní fronty ani hodnocení se v balíčku nerozšiřovala; jemná izolace starších front ve víceoborové třídě zůstává E. Nová docházka efektivní obor ověřuje již nyní.

## Kredity
Začátek 43,74. Poslední ověřený zůstatek 78,95; během práce přibylo 50 kreditů (není to záporná spotřeba). Rozdíl po zohlednění doplnění 14,79 kreditů. Hranice 8 nebyla dosažena.

Podrobnosti a návratový SQL: stage-one-result.md, stage-two-result.md, attendance-rollback.sql. Snímky ověření jsou v /tmp/browser/practice-package-one; jeden úzký snímek řádku zachytil pevnou hlavičku, proto není používán jako důkaz čitelnosti řádku; hlavní screenshoty a skutečný DOM/klik ověření potvrzují tabulku.
