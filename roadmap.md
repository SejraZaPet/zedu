## Regrese kurzoru při stránkování – 11. 12. 2026
- [x] Poslední měření zachováno, přepočet po 400 ms; ploché stabilní uzly napříč stránkami, fokus/výběr a otevřený panel.
- [x] 27 testů; Chrome: psaní po znacích na stranách 2–4 zachová uzly/fokus/panel (posun 0 px), Výživa editor/náhled/PDF 4 strany, Poživatiny 2, syntetický list shodný. Zápisy zachyceny před odesláním.
- [x] Samostatný commit, bez publikace/nasazení, DB změn a AGENTS.md; Safari/Firefox a fyzická tiskárna neověřeny.

## Sjednocení editoru a tisku pracovních listů – 10. 12. 2026
- [x] Skrytý stejný tiskový dokument měří bloky včetně spodní mezery; editor, náhled i PDF sdílí jediný algoritmus.
- [x] Nadpis se drží jen s prvním blokem; reálná Výživa má všude 4 strany a shodná ID, syntetický list také; 32 testů a build OK.
- [x] Samostatný commit 454970fe bez deploye, publikace, DB zápisů a úpravy AGENTS.md.

## Portál pracoviště: třídy, filtry a potvrzení – 7. 12. 2026
- [x] 1. Záložky tříd, počty čekajících týdnů a výchozí třída; commit 9fca14eb a testy.
- [x] 2. Klikací filtry lichý/sudý/čekající/vrácené uvnitř vybrané třídy; commit 26040d80.
- [x] 3. Tlačítko Všichni žáci, zvýraznění aktivního filtru a zachování třídy při návratu; commit cd38b058.
- [x] 4. Potvrzení bez checkboxu, s aktuálními hodinami a potvrzovacím dialogem; commit 4ddf9f5d.
- [x] Cílené testy 7/7 Vitest a 17/17 Deno; bez DB, publikace, deploye a AGENTS.md. Prohlížeč portálu bez PINu neověřen.

## Revize R1: automatická docházka po potvrzení pracovištěm – 6. 12. 2026
- [x] Migrace 0148–0153: třídní pouze čte, potvrzené P/N a časy, odeslané čeká s orientačními hodinami, draft/prázdný den nic, součty jen potvrzené; opravy OV/vedení s důvodem a původní validace.
- [x] UI bez hromadného ukládání a klikání pro třídního; součty, PDF a omezené přehledy nezahrnují čekající hodiny; 39 testů, typy, lint a rollback SQL.
- [x] Prohlížeč OV i třídní 1280/390 bez chyb a overflow, bez ostrých dat, publikace/deploye a úprav AGENTS.md; české hlášení s kredity.
- [ ] Transakční DB test je aktualizovaný, ale sandbox opět odmítl SET ROLE authenticated; transakce se vrátila a ostrá data jsou ověřena beze změny.

## Etapa R: docházka z deníku, kontrola a vracení týdnů – 6. 12. 2026
- [x] Původní R1 nahrazeno revizí výše; R2–R4 zůstávají beze změny.
- [x] R2: migrace 0142; známka 1–5/N, hodiny, odpracované dny a stavy přímo ve frontě, čtyři filtry a české řazení; 24 testů a typy OK.
- [x] R3: migrace 0143–0144; historie kontrol školy, hromadné označení/vrácení, práva a limit 200; žák vidí stav bez jména; 26 testů a typy OK.
- [x] R4: migrace 0145–0147; povinný důvod školy i pracoviště, neplatné staré hodnocení, zrušení kontroly, audit a opětovné odeslání; rollback SQL, 28 Vitest + 11 Deno testů, typy a prohlížeč 1280/390.
- [ ] Transakční DB test R1–R4 je připraven v `src/test/practice-stage-r-transaction.sql`, ale sandbox odmítl SET ROLE authenticated i EXECUTE RPC; není označen jako provedený.
- [x] Ostrá data ověřena beze změny (zkušební týden submitted, platné hodnocení, 0 kontrol/vrácení); bez publikace/deploye a úprav AGENTS.md; české hlášení s kredity.

## Etapa H: dobrovolné slovní hodnocení a N – 6. 12 2026
- [x] Nalezena všechna místa hodnocení, průměrů, čekajících stavů, exportů a přístupů; žádný jiný rozsah.
- [x] Migrace 0140 pro N a prázdný text, závaznost 1–5, důvod opravy, append-only a RLS beze změny; rollback a transakční testy připraveny.
- [x] Škola, portál a žák: vědomá volba 1–5/N bez výchozí volby, nepovinný text, srozumitelné N; třídní beze změny.
- [x] Průměry ignorují N; čeká versus potvrzeno N; exporty/PDF; testy, build a browser 1280/390.
- [ ] Plný školní rolí/RLS transakční test a rollback RPC čekají na privilegované spuštění; sandbox odmítl SET ROLE a CREATE FUNCTION. Portálový rollback test prošel, edge funkce nenasazena.
- [ ] Bez publikace/deploye, mazání, změn existujících dat a AGENTS.md; commit a české hlášení s kredity.

## Etapa K: žák vidí pracoviště a odpovědnou osobu – 6. 12 2026
- [x] Jedna čtecí SECURITY DEFINER RPC jen pro aktivní vlastní přiřazení, aktuální kontakt, demo/cizí žáci nic; bez změny RLS a dat, rollback v plánu.
- [x] Žák: karta pracoviště/adresa/kontakt, tel/mail odkazy, kontakt u nepřítomnosti a neblokující chyba; žádné automatické zprávy.
- [x] Škola: popisky odpovědné osoby, vysvětlení viditelnosti a informační pill chybějícího aktuálního kontaktu v seznamu/detailu.
- [x] Testy tel/mail a aktuálního kontaktu, build a browser 1280/390; bez deploye/publikace a AGENTS.md.
- [ ] Rollback identity přiřazeného/cizího/dema: blokováno schválením vydání konkrétní relace; nepřiřazený účet ověřen skutečnou RPC, šablona v plánu.

## Etapa N: povinné vyplnění každého plánovaného dne – 6. 12 2026
- [x] Zdokumentována a použita minimální migrace absent se stráženým rollbackem; existující data, práva a ostatní kontroly zachovány.
- [x] Databáze: nepřítomnost 0 h, zákaz koexistence, úplnost přes existující plánovací funkci, absent v RPC/portálu a potvrzení 0 h; povolené kontroly ověřeny rollbackem, 0 zbylých testovacích řádků.
- [x] Žák: nepřítomnost s důvodem, přepnutí zpět, blokace při fotkách, kompletní dny v UI/serveru a seznam chybějících pod tlačítkem.
- [x] Pracoviště, kontrola, omezený třídní přehled, výkazy/PDF oddělí nepřítomnost od práce; oficiální P/N/O beze změny.
- [x] 55/55 testů, typy/lint/build a browser 1280/390 s prací+nepřítomností+neúplným týdnem; bez deploye/publikace a AGENTS.md.
- [ ] Runtime servisního odeslání a potvrzení na skutečné DB čeká na testovací roli s UPDATE týdne/EXECUTE portálu; sandbox_exec to odmítá, definice a povolené kontroly ověřeny.

## Změna Ž2: odstranění věku z žákovyho UI – 6. 12 2026
- [x] Odstraněn checkbox věku a upozornění nad 8 hodin pouze z UI; minor_declared a migrace/RLS zachovány, při ukládání false.
- [x] Testy 86/86 souvisejících + 31/31 finálních, typy/lint/build OK; browser 1280/390 bez věkových textů, PATCH minor_declared=false, dirty/dialog/sticky zachovány, bez ostrých zápisů, deploye/publikace a AGENTS.md.

## Etapa Ž2: opravy žákovyho deníku – 6. 12 2026
- [x] Limit 3 fotek včetně uložených předán do stávajícího uploadu; tlačítko zákaz při naplnění a komponentní test 2 uložené + 1 nová.
- [x] Stav neuloženo v editoru a pill dne, uložený den bez neuložené změny zůstává zapsáno; původní dědění minor_declared bylo pozdějším rozhodnutím nahrazeno úplným odstraněním věkového UI.
- [x] Dialog odeslání: počet X/Y, české upozornění na chybějící dny bez blokování a aktuální text potvrzení/vrácení pracovištěm.
- [x] Mazání neexistuje v edge funkci ani RLS/storage; UI neimplementováno. Přesný návrh akce, vlastnictví, stavu, atomické RPC, soukromého objektu a auditu v `.lovable/plan/practice-student-stage-z2/delete-attachment-proposal.md`. Název pracoviště žák stávajícím RLS číst nesmí, UI beze změny.
- [x] 196/196 Node testů + 6/6 komponentních testů, typy/lint/diff/build OK. Browser dočasný schválený žák s lokálně zachycenými odpověďmi 1280/390: dirty pill, 1 z 5, varování 4 dny, nový text, bez přetečení/pageerror/ostrých zápisů; fotky v browseru nedostupné, limit ověřen komponentně. Bez deploye/publikace a AGENTS.md.
- [ ] Odebrání uložené přílohy čeká na schválení minimálního backend návrhu; do té doby žádná změna backendu/RLS/storage.

## Etapa U: přestavba učitelské stránky – 6. 12 2026
- [x] Kontrola týdnů jako výchozí záložka správce, docházka podle stávajících práv, nastavení pouze pro rights.manage; omezený třídní přehled beze změny práv. Čtecí docházka jen OV zůstává v Kontrole podle původní podmínky tabs.attendance.
- [x] Mobilní karty týdnů, overdue pill, segmentované záložky, role/pills a sticky PDF třídy/tiskový náhled bez změny exportů. Karty s reálnými čekajícími řádky nebyly v dostupné třídě k zobrazení.
- [x] Nastavení jako číslované karty, rozbalovací formuláře a sbalené výjimky/historie se zachováním současných akcí, validací a textů.
- [x] 186/186 testů, typy, lint/diff check a automatické sestavení OK; skutečný browser view-as teacher 1280/390 bez přetečení/pageerror, tři záložky a rozbalení formulářů. Tři kombinace práv a výchozí záložky ověřeny testy. Bez dat/RLS/RPC, deploye/publikace a AGENTS.md.
- [ ] Samostatný Export oboru nebyl doplněn: v PracticeReports dosud neexistuje a nový rozsah exportu by překročil čistě UI etapu; zachován skutečný export třídy. Vyžaduje samostatné schválení funkční změny.

## Upřesnění D: zápis přímo v týdnu – 6. 12. 2026
- [x] Odstraněn horní formulář; všechny plánované dny, přímá úprava, fotky po uložení dne přes stávající službu a původní validace/zámek/odeslání. Uložené dny mimo aktuální turnus zůstávají viditelné.
- [x] Hero/režim/období z dostupných dat, čipy týdnů, součty, read-only týden, zelené potvrzení a mobilní sticky odeslání 390 px; plán hodin se bez dostupného údaje nezobrazuje.
- [x] 287/287 regresních testů, lint/diff check a automatické sestavení OK. Browser s dočasně schváleným testovacím žákem a lokálně zachycenými odpověďmi: zápis dne, dialog, read-only/potvrzení, 1280/390 bez přetečení/chyb; žádné ostré zápisy. Skutečná služba fotek neověřena (je řízena stávajícím příznakem dostupnosti). Bez deploye/publikace, DB/RLS/RPC/dat a AGENTS.md.

## Vizuální balíček Digitálního deníku – 6. 12. 2026
- [x] B: učitelský deník a docházka – karty, stavy, tabulka/mobilní mřížka, zachovat práva a exporty; commit 1d6c934a.
- [x] C: zaměstnavatelé – karty pracovišť, stavové záložky a mobilní akce; zachovat stávající správu; commit e534e90b.
- [x] D: žákův deník – hero, souhrny, týdenní karty a mobilní akce bez změny ukládání; commit 7d0e2dfa.
- [x] E: portál pracoviště – PIN, žáci, hodnocení a mobilní akce bez změny zabezpečení; commit 5c6997db.
- [x] F: učitel, zaměstnavatelé a veřejný PIN ověřeny 1280/390 bez přetečení; 185/185 testů, typy a build OK; bez dat, DB/RLS/RPC, publikace/deploye a AGENTS.md. Žák a přihlášený portál neověřeny v browseru pro chybějící roli/přístup.

## Doplnění balíčku 1 – PDF a tisk, 6. 12. 2026
- [x] Docházka: od–do, A4 na šířku, legenda, součty, hlavička, stránky, pouze autorizovaná data; skutečné PDF Č3.A má 6 stran, otevřeno.
- [x] Zaměstnavatelé: seznam pracovišť oboru, kontakty/stav/počty bez jmen žáků; skutečné PDF 1 strana, otevřeno.
- [x] Otevřena skutečná PDF a náhledy 1280/390, 77/77 testů, build OK; bez deploy/publikace/AGENTS.md a zápisů dat. Hlášení pdf-result.md, commit před závěrem.

## Balíček 1 – učitelský deník, schváleno 6. 12. 2026
- [x] Etapa 1: přepínač tříd/počty, záložky podle práv, omezený třídní přehled, zaměstnavatelé na samostatné stránce a dlaždice; 45/45 testů, browser 1280/390, build OK. Důvod spolupráce a bezpečné trvalé mazání čekají na schválení návrhu v cooperation-proposal.md.
- [x] Etapa 2: aktivovány pouze nové objekty docházky (0135–0137), mřížka/týden/P-N-O/read-back, školní izolace; 105/105 testů, skutečné DB rollbacky (OV, třídní, kombinace, bez práv, demo/anon, svátky, parita, individuální vyloučení, zachování nastavení), browser 1280/390 se zablokovaným zápisem, 0 trvalých řádků docházky, build OK.
- [x] Etapa 3: reálný browser 1280/390 jako administrátorka view-as teacher/school_admin; klávesnice, navigace, obnova, 21 žáků Č3.A, žádné pageerror/přetečení; 117/117 regresních testů, build OK; čtyři skutečné učitelské identity ověřeny DB rollbackem, nikoli jejich browser relacemi. Hlášení připraveno.
- [ ] Blokované ověření: samostatné browser relace jen OV / OV+třídní / jen třídní / bez práv vyžadují povolené přihlášení těchto účtů; nebyly nahrazeny admin view-as ani simulací.
- [ ] Důvod spolupráce a bezpečné trvalé mazání: čeká na schválení minimálního rozšíření a serverové atomické kontroly historie; existující tabulky/RLS se nemění.
- Omezení: nic nepublikovat/nedeployovat, AGENTS.md neměnit, žádné trvalé změny dat Tyny ani existujících tabulek/RLS. Návrh Claude vyžaduje přihlášení a není dostupný; rozvržení podle písemného zadání.

## Nejvyšší priorita: Přidat období – 6. 12. 2026, 09:12 UTC
- [x] Ověřen nový skutečný stav: období Č3.A 30. 11. 2026–30. 6. 2027 vzniklo 09:11:54 UTC; HTTP POST 201 a následné čtení 200. Historický neúspěch ani nestisknutí tlačítka není doloženo.
- [x] Browser 1280/390, skutečná administrátorka ve školním náhledu: období viditelné, samotné vyplnění nezapisuje, kliknutí odešle správné květnové hodnoty do požadavku zablokovaného před odesláním a ukáže chybu; žádné trvalé zápisy ani přetečení.
- [x] DB transakce vrácené zpět: dočasné květnové období projde pod právy administrátorky, my_practice_diary_classes pod přesnou identitou žáka vrací Č3.A; stejně i bez dočasného období. Původní řádek zachován a dočasný řádek neexistuje.
- [x] 54/54 regresních testů, ESLint a diff check bez chyb, automatické sestavení OK; hlášení a nespuštěný návrh INSERT v `.lovable/plan/practice-period-click/`. Aplikace/DB/RLS/AGENTS.md nezměněny, žádné trvalé zápisy ani publikace/deploy. Poslední zůstatek 44,34 kreditu.

## Vysvětlivky období praxe – 6. 12. 2026, 09:06 UTC
- [x] Doplněno 13 českých vysvětlivek a úvodní věta; skutečně otevřeny klávesnicí/dotykem, Escape vrací zaměření.
- [x] Překryv turnusu: vysvětlení a odkaz na přesnou původní předvolbu bez automatického zápisu; 3 nové testy překryvů.
- [x] Skutečný školní náhled 1280/390: Č3.A 21 žáků, vybrán Žák Testovací; individuální turnus a denní výjimka připraveny, neuloženy. Odkaz překryvu zaměří ukončení; 0 skutečných zápisů/chyb/přetečení. 39/39 testů, lint 0 chyb (1 upozornění), sestavení OK; hlášení `.lovable/plan/practice-help/result.md`. Bez deploye/publikace, dat, DB/RLS a AGENTS.md.
- [ ] Samostatný formulář zařazení/vyloučení žáka z období neexistuje; minimální řešení navrženo v hlášení, realizace čeká na navazující zadání. Skutečné uložení individuálních záznamů čeká na povolený zápis Tynou.

## NEJVYŠŠÍ PRIORITA: diagnostika zmizelého nastavení – 6. 12. 2026, 08:43 UTC
- [x] Čtení ostré DB: prázdná období/přepsání/výjimky, čtyři zachované předvolby; přesun a ukončení zapisují pouze placementy, spouštěče nemění jiné nastavení.
- [x] Audit historie 0124–0134 a testů: žádné doložené provedené mazání těchto čtyř tabulek; některé původní SQL záznamy jsou zkrácené, nelze zaručit kompletní historii ani připsat konkrétního původce. Statistiky zahrnují vrácené operace.
- [x] Hlášení a textový INSERT v `.lovable/plan/practice-settings-audit/`; 58/58 testů, lint/diff check a automatické sestavení OK. Skutečný browser 1280/390 odešle správné květnové hodnoty do zablokovaného požadavku a ukáže chybu; 0 skutečných zápisů. Stav 0/0/0/4 i oba presety Č3.A na konci beze změny. Žádné nové transakční testy proti DB.
- [ ] Obnova historických hodnot čeká na existující zálohu/export či úplný původní záznam; nic neobnovovat automaticky.
- Bez publikace/deploye, změn dat, DB/RLS nebo AGENTS.md; pouze diagnostické podklady a regresní testy.

## NEJVYŠŠÍ PRIORITA: období praxe a dlaždice – 6. 12. 2026, 08:28 UTC
- [x] Ověřeno 0 období, aktivní modul/obory a žádné přepsání žáka; zápis administrátorky v rollbacku projde a aktivuje Č3.A. Historický neúspěšný požadavek není dostupný. UI potvrzuje přesný read-back a chyby, odlišuje turnus od období. INSERT pouze navržen.
- [x] Žák: stejně velké Učím se / Deník praxe vedle sebe; stávající aktivace zachována. Skutečný admin view-as user 1280/390 bez přetečení, aktivní dlaždice také jednotkově testována.
- [x] Kontrola deníku praxe a počet čekajících týdnů podle existujících práv; stejná stránkovaná 90denní fronta a menu, třídní bez managed tříd frontu nečte. Bez nových práv.
- [x] 109/109 cílených/regresních testů, lint a automatické sestavení OK; skutečný browser 1280/390 (admin, školní náhled), DB rollback žák/třídní/OV/kombinovaný admin/bez práv. Po rollbacku 0 období a původní placement aktivní. Výsledek `.lovable/plan/practice-periods-dashboard/result.md`.
- [ ] Historickou příčinu potvrdit pouze s původním požadavkem/odpovědí Tyny; dostupná telemetrie ho neobsahuje.
- [ ] Úspěšné uložení UI + skutečný žák a čtyři samostatné učitelské browser relace: čeká na Tynino uložení období a povolené relace příslušných účtů; zákaz trvalých zápisů zachován.
- Bez publikace/deploye, změn RLS, praxových dat a AGENTS.md; první přihlášení vyvolalo běžný automatický čas aktivity administrátorky, další browser běhy mají zápisy blokované. Jemná izolace žáků víceoborové třídy zůstává samostatná etapa E (bez zásahu do DB).

## NEJVYŠŠÍ PRIORITA: chybějící akce ve školním náhledu – 6. 12. 2026, 08:10 UTC
- [x] Skutečný přihlášený browser reprodukoval: RPC capabilities true/true, canAssign true, archived false; školní filtr odstranil capabilities, tlačítka 0/0/0. Nejde o chybu DB ani archiv.
- [x] Zachována pouze známá scalar metadata capabilities; školní/žákovské filtry beze změny. Nová verze query key nepoužije starou oříznutou cache.
- [x] 60/60 cílených testů (Node; výchozí jsdom má nefunkční canvas.node), lint/diff check a automatické sestavení OK. Skutečný browser 1280/390: globální admin i view-as, po přepnutí i reloadu všechny tři akce v seznamu i detailu; dialogy otevřeny/zrušeny, 0 zápisových RPC/0 chyb stránky/bez přetečení.
- [x] Aktivní Č3.A `02c591fb-d441-4a5a-a723-5d6e792e6299` má ended_at NULL a je jediný „Aktuálně zde“; stará Č2.A ukončena a pouze v historii. Přesun nemá jiné cílové pracoviště; uložení/zápisy ani bezli.cz neověřeny. Hlášení `.lovable/plan/workplace-actions-view-as-result.md`.
- Bez publikace/deploye, změn DB/RLS/dat a AGENTS.md; ověření změn zobrazení, nikoli zápisů Tyny.

## NEJVYŠŠÍ PRIORITA: ukončení, přesun a období pracoviště – 6. 12. 2026
- [x] Ověřena chybějící ostrá RPC; původní validátor/čtečka, nové definice a rollback SQL jsou v `.lovable/plan/practice-placement-actions/`.
- [x] Aktivovány `practice_end_workplace_student` a atomické `practice_move_students` v 0133/0134; pouze zkrácení/ukončení aktivního placementu, historie a identity zachovány. OV jen obor pracoviště, vedení/admin; třídní/demo/anon odmítnuti.
- [x] Přidány „Přesunout jinam“ a „Změnit období“, capabilities z DB a srozumitelná chyba bez technického textu.
- [x] Skutečné vrácené transakce: ukončení, přesun 1/50, změna období, překryv, cizí obor, třídní/demo/anon a zákaz změn identity/prodloužení. 16/16 testů, typy, lint, build a browser 1280/390 prošly.
- [x] Placement `794a47e3-c4e2-4791-b666-43552ff7608c` ani jiná data Tyny nezměněna; řádek už byl před migrací ukončen. UPDATE na Č3.A je pouze textový návrh. Bez publikace, deploye a AGENTS.md.

## PRIORITA: české řazení všech 24 seznamů, členové třídy a škola žáka – 6. 12. 2026
- [x] Použito sdílené `student-name.ts` na všech 24 inventarizovaných místech; žebříčky, náhodné skupiny, časové fronty, pořadí pokusů a schémata CSV zachovány.
- [x] ClassMembersDialog: české klientské řazení a „Příjmení Jméno“ v Členech/Přidat, hledání bez diakritiky, kompletní stránkování kandidátů a skutečný žák mimo školu v nabídce.
- [x] Uložení školy potvrzuje až read-back přesné hodnoty; chyby/odchylky mají toast. Tabulka a filtr používají vazbu školy. Prokázáno, že minulý průchod byl pouze simulace; konkrétní starší Tynin pokus v telemetrii není.
- [x] 50/50 testů, typy, lint nových funkcí, build a prohlížeč 1280/390 se simulovanými zápisy; 0 ostrých změn. Hlášení `.lovable/plan/student-name-sorting/all-24-result.md`. Bez publikace, deploye, DB/RLS/dat a AGENTS.md.

## Výběr školy ve správě uživatelů – před A/B/C/E, 6. 12. 2026
- [x] Příčina: detail uživatele načítal pouze volný text školy a neměl výběr vazby school_id; všechny 3 školy jsou v DB a globální admin je smí číst.
- [x] Sdílený SchoolCombobox pro všechny školy včetně demo, hledání bez diakritiky/velikosti písmen a „Bez školy“; zapojen v detailu, novém uživateli a nepřiřazených učitelích. Hromadný import beze změny.
- [x] Globální admin má potvrzovanou jednotlivou změnu school_id u všech rolí; ostatní akci nemají. Stávající RLS beze změny, prázdná odpověď se nehlásí jako úspěch.
- [x] 9/9 cílených testů, lint nových souborů, diff check a automatické sestavení OK. Browser skutečného žáka 1280/390: všechny školy, hledání, potvrzení, simulované přiřazení/odebrání; 0 ostrých zápisů, profil dále school_id NULL. Detail 390 bez přetečení; původní široká tabulka pozadí nadále rozšiřuje stránku.
- [x] Hlášení `.lovable/plan/user-school-assignment-result.md`; samostatný commit bez publikace, deploye, DB/dat a AGENTS.md.

## Kandidáti praxe podle členství ve třídě – před A/B/C/E, 6. 12. 2026
- [x] Ověřit RPC, skutečné členství testovacího žáka, obory Školní jídelny a role učitelky; žádné změny dat.
- [x] Kandidáty u pracoviště, oborů a turnusů odvodit z class_members/classes školy; vyřadit teacher/school_admin/admin a staff role, zachovat práva čtení/přiřazování.
- [x] Ověřit a opravit jen nové přiřazovací RPC bez podmínky profiles.school_id; původní objekty beze změny. Výslovně určený preview žák je v těchto seznamech praxe povolen.
- [x] Skutečný DB test v ROLLBACK: nabídka a přiřazení prošly, učitelka nenabídnuta, vše vráceno. Přesun bezpečně odmítl stávající validátor; funkční přesun nadále patří do C.
- [x] Testy, automatické sestavení, české hlášení a samostatný commit; bez publikace, deploye a AGENTS.md.

## České řazení žáků – před A/B/C/E, 6. 12. 2026
- [x] Jedna sdílená pomocná funkce pro „Příjmení Jméno“, české řazení a prázdná příjmení na konci; jednotkové testy zadaných příkladů.
- [x] Nasazeno v celém deníku: obory, pracoviště a historie, turnusy, fronta, přehledy/PDF, portál i školní seznam. Bez SQL/RPC změn; QR list nadále bez jmen.
- [x] Zmapováno 24 dalších seznamů; mimo deník žádná změna. Navazující bezpečná etapa čeká na rozhodnutí Tyny, inventura je v `.lovable/plan/student-name-sorting/result.md`.
- [x] 155/155 logických testů, ESLint/diff check, automatické sestavení OK; browser 1280/390 pro přehled/PDF, frontu, obory/pracoviště a portál. České hlášení připraveno; samostatný commit, bez publikace a AGENTS.md.

## Pokračování 6. 12. 2026 – portál, role, A/B/C/E
- [ ] 1: Klíč ověřen pouze názvem; server přesunut (d42f63e9), explicitní veřejné verify_jwt=false. BLOKÁTOR: skutečný endpoint opakovaně 404; HTTP/PIN/žák/potvrzení neověřeno. Browser 1280/390 pouze bezpečné nedostupné hlášení, bez přetečení. Ruční deploy ani publikace se nespouštěly.
- [x] 2: Oprava 0127 znovu ověřena skutečnou transakcí ROLLBACK: třídní obě přiřazení odmítnut/obory čte; OV vlastní OK/cizí odmítnut/nepřeřadí; vedení/admin OK, demo/anon odmítnut. QA třída/firma/pracoviště 0, obory 6/role 24. UI/manuály již sjednocené, bez další změny rolí.
- [ ] 3A: Definice + rollback, test před aplikací; vrácení/opětovné odeslání.
- [ ] 3B: Definice + rollback, test před aplikací; závazné potvrzení do fronty/žáka/PDF, soukromí třídního.
- [x] 3C: Definice + rollback, vrácené testy; přesun bez ztráty historie aktivován 0133/0134.
- [ ] 3E: Definice + rollback, test před aplikací; efektivní obor napříč přístupy.
- [x] Hlášení `.lovable/plan/practice-continuation/result.md`; 45 unit + 10 Deno, Deno check a automatické sestavení OK. A/B/C/E NEZAHÁJENO kvůli neověřenému kroku 1. Průběžná spotřeba 3,60/zůstatek 54,48. Bez publikace, ručního deploy a změny AGENTS.md.

# Roadmap

## Přednost 6. 12. 2026: správná třída placementu, viditelnost a žákovský deník

- [x] Původní funkce členství při výběru vyžadovala, ale UI výběr třídy nepředávalo a chyběla závěrečná kontrola; nová funkce/UI zapisuje jen ověřenou členskou třídu se shodným oborem. Historický INSERT Č2.A bez auditu nejde zpětně prokázat.
- [x] Aktuální i historické placementy se zobrazí bez podmínky shody třídy a s varováním; řádek 794a47e3… zůstal beze změny, UPDATE na Č3.A je pouze textový návrh.
- [x] Správa třídy vysvětluje obor+období a tlačítko přesune fokus na nastavení; žákovská dlaždice zůstává podle původních pravidel.
- [x] Reálný DB rollback prošel: odmítnutí Č2.A, zápis Č3.A, dlaždice po období, viditelný původní placement; po návratu 0 dočasných řádků. 15/15 testů, lint, typy, build a browser 1280/390 OK. Hlášení `.lovable/plan/practice-placement-membership/result.md`.

## Korekce 6. 12. 2026: technický účet náhledu a běžní testovací žáci

- [x] Technický účet `f5e87e00-4b0f-4ebc-9346-f2186d9101fe` nepoužívat jako žáka; připraven bez aktivace návrh opravy čtyř nových funkcí, která obnoví vyloučení `is_preview_student`.
- [x] Ve skutečné DB v rollbacku ověřeni Kryštof Žák a Jakub/Klára/Matěj po dočasném přidání do Č1.A: kandidáti Školní jídelny, roster i období dotazů ClassMembersDialog se zapnutým „mimo školu“. Po rollbacku 0 dočasných členství/oborů/historie.
- [x] Řazení/formát jmen, výběr školy a zpětné potvrzení uložení beze změny; 22/22 testů, browser 1280/390, build OK, skutečné zápisy 0, samostatný commit.
- [ ] Aktivace `restore-preview-student-exclusion.sql` čeká na samostatné schválení změny čtyř existujících funkcí; aktuální zákaz DB změn ji nedovoluje.

## Přednostní oprava práv přiřazování – 5. 12. 2026, 23:03 UTC
- [x] Migrace 0127 omezila tři nové funkce na OV vlastního oboru/vedení/admin školy; třídní jen čte obor své třídy, spf_read beze změny.
- [x] Přiřazovací ovládání skryté v obou obrazovkách, OV nabídka jen jeho obory; manuály sjednocené.
- [x] Skutečná transakční matice s ROLLBACK: třídní odmítnut oběma RPC/čte obory, OV vlastní OK/cizí odmítnut/nepřeřadí, vedení/admin školy OK, demo/anon blokované. 153 unit/regresí, lint dotčených souborů a automatické sestavení OK. Browser 1280/390 se simulovanými právy a zápisy, read-back. Report `.lovable/plan/practice-assignment-rights/result.md`; commit na konci.
- A/B/C/E stále čekají pořadí aktivace portálu; D definitivně zrušen.

## Schválené navazující změny A–E – 5. 12. 2026, 22:54 UTC
- Pořadí výslovně až po dokončení předchozí aktivace. Aktuální blokátor po 6. 12.: klíč existuje a server je v cílové složce, ale skutečný endpoint vrací 404; dokončení kroku 1 neověřené. Nežádat opakované schválení A–E.
- [ ] A: vrácení týdne s důvodem, úpravy a nové odeslání, historie stavů, potvrzený týden uzamčený.
- [ ] B: závazné potvrzení portálu do týdnů/hodnocení/fronty/žákovského čtení/PDF; třídní jen docházka.
- [x] C: přesun se zkrácením původního období a zachováním historie bez mazání aktivován 0133/0134.
- [x] D ZRUŠEN Tynou 23:03 UTC: třídní nepřiřazuje nic; žádné rozšiřování původních pravidel pro třídního.
- [ ] E: Vedoucí OV pouze vlastní efektivní obory ve frontě/hodnocení/přehledech/docházce/PDF; nepřiřazené žáky víceoborových tříd vedení/admin; třídní obor bez hodnocení.
- Před každým zásahem uložit původní/novou definici a rollback do .lovable/plan, skutečné transakční testy před aplikací. Zachovat demo/anon ochrany a skutečné řádky. Bez publikace a AGENTS.md; mimo tento rozsah existující objekty neměnit.
- Zatím změněna pouze fronta práce; žádné aplikační/DB změny A–E ani testy A–E neprovedeny.

## Aktivace nových objektů deníku – 5. 12. 2026
- [x] Kontrola katalogu a SQL; aplikovány 0124/0125 a oprava pouze nové funkce 0126. Kontakty 0123 a obory 0119/0120 již existovaly, pouze ověřeny.
- [x] Skutečné granty/RLS a poradce; ROLLBACK 150 žáků, kontakty, PIN, potvrzení 4h, A/B, replay/zrušení, demo/anon. Testovací tabulky po návratu 0; obory 6 a role 24 beze změny. 45 unit + 18 Deno, check a automatický build OK.
- [ ] Server přesunut d42f63e9 po ověření přítomnosti klíče; skutečný endpoint 404, dokončení čeká ověřitelné automatické zpřístupnění. Ruční deploy nebyl volán.
- [x] Report `.lovable/plan/practice-activation/result.md`, průběžné kredity 11,70 / zůstatek 69,25; bez publikace, AGENTS.md a propojení starých hodnocení.
- [x] practice_end_workplace_student aktivována se schváleným zkrácením/ukončením původní practice_placements v 0133; bez mazání a změn existujících dat.

## Hromadné přiřazování u pracoviště – 5. 12. 2026
- [x] Nové čtecí a hromadné funkce jen jako návrh a místní ROLLBACK; původní objekty beze změny.
- [x] Přidat žáky u pracoviště, obor/třída/jméno/bez pracoviště, období, počty a historie; odkaz místo starého formuláře. Bez aktivovaných RPC je ovládání bezpečně vypnuté.
- [x] 72 unit/regresních testů, místní SQL ROLLBACK (150 žáků, atomické selhání, obor/škola, role, 501 odmítnuto, demo/anon, expirace modulu, ukončení/historie a prokázaný blok přesunu), browser 1280/390 se simulovanými zápisy, lint nových souborů a automatické sestavení OK. Report připraven, commit na konci.
- [x] Čtecí a hromadné přiřazovací RPC aktivovány 0125; ukončovací RPC neaktivována kvůli UPDATE původní tabulky (viz aktivace výše).
- [x] Schválený přesun zkracuje původní valid_to v 0133/0134 a čtečka ukončené řádky zobrazuje; konflikt, identity a historie zůstávají chráněné.
- [x] Vstup třídního do přiřazování zrušen opravou zadání 23:03 UTC; třídní jen docházka a obor, bez hodnocení.

## Izolace náhledu školního admina – 5. 12. 2026
- [x] Příčina: banner mění pohled, nikoli globální relaci; seznam tříd postrádal školní filtr.
- [x] Centrální školní filtr seznamů a RPC deníku, fail-closed bez školy, oddělení cache náhledu.
- [x] 47 regresních testů, lint nových souborů a automatické sestavení OK. Přihlášený browser Žatec 1280/390: 14 aktivních tříd pouze vlastní školy, Charbulova skryta v seznamu i přímém detailu; školní panel a deník bez Charbulovy a bez pageerror. Bez DB změn, nasazení a AGENTS.md.
- [ ] Skutečná RLS s přepnutou identitou neověřena: čtecí nástroj nemá právo SET ROLE authenticated.

## Dvě úrovně kontaktů – 5. 12. 2026
- [x] Nové objekty pro firmu/pracoviště, všechna kontaktní pole volitelná, hlavní osoba a firemní spojení.
- [x] Formulář, firemní osoby/poznámka, CSV, koncepty a adresát pozvánky s fallbackem bez odesílání.
- [x] Testy validace/RLS rollback/browser, závěrečné ověření a commit bez deploye/AGENTS.md.

- [ ] Produkční RLS se zápisy čeká privilegované testovací připojení; místní rollback a skutečné ověření práv čtením prošly. Krok 2/odesílání beze změny a vypnuté.

## Kontakty zaměstnavatelů – 5. 12. 2026
- [x] Oddělené telefon/e-mail/funkce, více kontaktů a hlavní kontakt v nové tabulce bez změn starých objektů.
- [x] Formulář, CSV, šablona, autorizované tel/mailto a zachování konceptů.
- [x] Validace/unit/RLS rollback/browser a commit, bez deploye/e-mailů/AGENTS.md.

- [ ] Plné skutečné RLS se zápisy neověřeno: prostředí nemá EXECUTE is_demo_user; místní rollback prošel. E-mailový krok 2 čeká propojení Resendu.

## Přístup pracoviště PINem – krok 1, 5. 12. 2026
- [x] Veřejná pozvánka mimo auth/assistant, noindex, fragment odstraněn před požadavky; PIN, relace, seznam žáků, týdny a jednorázové potvrzení.
- [x] Nové service-only SQL (6 tabulek + RPC) a serverový zdroj mimo automatické nasazování. Izolovaná místní transakce s ROLLBACK; skutečná DB beze změny.
- [x] Školní A4 list s QR/PINem, jednorázové skrytí PINu, stav a okamžité zrušení, e-mail vypnutý. Tiskový dokument ověřen, fyzický tisk ne.
- [x] 40 frontendových/regresních + 17 Deno testů; Deno check, lint, build OK; SQL izolace A/B/demo/anon/authenticated, PIN 5/10 min, nečinnost 30 min, expirace modulu/pozvánky, nonce a replay prošly. Browser 1280/390 proti místnímu serveru/DB, read-back po reloadu; konečně 0 místních tabulek.
- [ ] Schema portálu aktivováno 0124/0126 a skutečný DB rollback prošel; server nadále čeká PRACTICE_PORTAL_PEPPER od Tyny a poté přesun zdrojů; aplikace nepublikována.
- [ ] Propojení potvrzení do existující fronty, žákovského hodnocení a PDF čeká změny existujících čteček/validátorů (v tomto kroku zakázané); pouze vypsány v reportu.

## Více oborů Vedoucího OV – 5. 12. 2026
- [x] Zaškrtávání šesti oborů po učitelích, diff, potvrzení odebrání, historie a přehled všech oborů. Třídní může mít více tříd; jeden otevřený třídní na třídu.
- [x] DB indexy a transakční víceoborová práva s ROLLBACK prošly: dva obory/třídy, třetí nepřístupný, odebrání, sdílené pracoviště, více učitelů pro obor, více tříd pro třídního. Počty beze změny.
- [x] 29 unit testů prošlo (Node fallback kvůli canvas.node), lint dotčených souborů bez chyb, sestavení OK. Přihlášený browser 1280/390 se simulovanými zápisy prošel. Detail a omezení: .lovable/plan/vice-oboru-ov-vysledky-2026-12-05.md.

## Samostatný blok ZAMĚSTNAVATELÉ – doplnění 5. 12. 2026
- [x] DB/RLS transakce prošly: vytvoření, A/B/více oborů, historie, dohody, hash/rotace/expirace/limit pozvánek, archiv/obnova, atomický import/duplicity/limity/UTF-8/HTML/vzorce, helpery a placement; bez trvalých dat.
- [x] Browser desktop 1280/mobil 390: skutečná relace + simulované zápisy do viditelného výsledku, chyby formuláře, kopírování odkazu/textu, historie a dohody, archiv/obnova, CSV preview/import/HTML, loading/error/retry, filtry a 1205 řádků/stránkování, Tab/Escape focus. Napojení F3 aktivní vs archivované firmy/provozovny a historie prošlo.
- [x] Opravy s testy: importní guard 0114 bez RLS/grant změn, načítání všech stránek, obnova/kopie textu/viditelné chyby, aktuální missing dohoda, focus návrat, F3 archiv firmy; 42 cílených testů a lint dotčených souborů prošly, build OK. Konečné počty shodné s výchozími, F2/placements 0, modul 1 a Tynino přiřazení 1 ponechány. Podrobná samostatná tabulka v .lovable/plan/zamestnavatele-audit-2026-12-05.md.
- [x] Celá unit sada po doplnění: 2155 prošlo / stejných 13 předexistujících selhání, 363 souborů; nová regrese zaměstnavatelů žádné selhání. Zápisové zákazy pěti neoprávněných identit transakčně prošly.
- [ ] Jednorázové přijetí pozvánky čeká F2b/účty (zakázané); jedinečný název firmy bez IČO vyžaduje rozhodnutí Tyny, žádná nová unikátnost zavedena. Úplná měřená přístupnost a ostrý browser zápis zůstávají neověřené (zápisy simulované dle schválení).

## Kompletní audit deníku – 5. 12. 2026
- [x] Celá unit sada: 2144 prošlo / stejných 13 původních selhání mimo deník; lint 4577 chyb / 209 varování, automatické sestavení OK. Samostatný typecheck/produkční příkaz neproveden kvůli pravidlům platformy.
- [x] 0112 schválené odebrání EXECUTE dvou triggerů ověřeno; úplný rollback v auditním plánu.
- [x] Opravy 0113 nových funkcí: turnus/svátky na serveru, čitelnost historie bez aktivního modulu; klient sekundy a CSV prefixy, testy 63/63. ROLLBACK regrese mimo-turnus i F4 cizí týden/překryvy/9h/odeslání/lock prošly. F2 obory/vedení/třídní/demo prošlo.
- [x] Přihlášený panel 30 školních obrazovek desktop/mobil, checklist/query/zpět, učitelské přehled/úkoly/kalendář; žákovský zápis pouze místní simulace. Bez přetečení/pageerror/4xx/5xx v čtecím průchodu. Advisor 367→363, scan 7 mimo-deníkových nálezů ponechán.
- [ ] Audit stále nekompletní: úplná INSERT/UPDATE/RPC matice 13 identit a opakování SELECT/DELETE po opravě testovacího očekávání jiné školy; DB expirace/módy a svátková shoda 2026–2028; úplná a11y/error/loading a skutečné zapisovací browser průchody. Bez bezpečné trvalé testovací relace nelze ověřit UI zápis proti DB bez porušení zákazu trvalých dat.
- [ ] Historie po expiraci funkčně upravena, ale konečná transakční simulace expirace zbývá; ruční školní volna a přílohy čekají dosavadní schválení zdroje/politik.
- Finální data: během auditu vznikl skutečný modul školy (07:14:09 UTC), ponechán; school_modules 1, Tynino přiřazení 1 nedotčené, ostatních 13 tabulek 0. Žádné testovací řádky nezůstaly. Podrobný výsledek: .lovable/plan/digitalni-denik-audit-vysledky-2026-12-05.md. Bez deploye/AGENTS.md/auth účtů/e-mailů.

## Pokračování deníku – 4. 12. 2026, 18:00 UTC
- [x] Bod 1: F2 seznam firem/pracovišť, obory, historie kontaktů/dohod, archiv, příprava/kopírování pozvánek, CSV náhled a atomický import; migrace 0107 čtyř složených FK indexů. RLS test s ROLLBACK: vedoucí vlastní obor, vedení všechny obory pouze své školy, třídní/demo nic, rotace pozvánek. Všech pět F2 tabulek 0, F1 moduly/obory 0, Tynino přiřazení 1 ponecháno. Browser: reálná přihlášená prázdná stránka + místně simulovaný průchod formuláři bez ostrých zápisů; desktop/mobil, bez chyb. Testy importu prošly, automatické sestavení OK. Ostré UI zápisy kvůli zákazu trvalých testovacích dat neověřeny.
- [x] Bod 2: boční skupinové menu, horní mobilní výběr, stabilní ?view adresy/zpět, rozdělené obory/třídní, OV a období, checklist nastavení a zástupná volna. Přihlášený browser prošel všech 12 původních obrazovek (Lidé a práva rozdělené) i nové položky; mobil 390 px bez vodorovného přetečení, zpět funguje, 0 chyb stránky. 31 unit testů prošlo, automatické sestavení OK. Obsah původních nástrojů zachován, jejich skutečné zapisovací akce se netestovaly. Bez DB změn.
- [x] Bod 3 (povolená část): migrace 0108 nové předvolby/přiřazení/výjimky + funkce/roster, bez existujících RLS/dat. UI v období školy a učitelském deníku: dny/parita/blok/třída/žák, týdenní kalendář, přiřazení na pracoviště, ukončovaná historie. 12 jednotkových testů pravidel, transakční test správy/žáků/třídního/dema/překryvů/členství/historie s ROLLBACK prošel, nové tabulky 0, F1 moduly/obory 0 a Tynino přiřazení 1. Browser desktop/mobil s místně simulovanými zápisy/read-back, bez přetečení/chyb; automatické sestavení OK. Školní ruční prázdniny čekají na jednoznačné schválení původní samostatné migrace; generátor přijímá school-days.ts + české svátky, skutečné školní volno není propojeno. Neověřeny ostré UI zápisy. Před aplikací opraven název preview_students.student_id a serializace souběžných přiřazení zámkem žáka, nikoli třídy (bez UPDATE skutečných řádků).
- [x] Bod 4 (povolená část): migrace 0109 nové týdny/dny + omezené docházkové RPC; žákovská dlaždice z autorizovaného RPC, zápis OD–DO, dopočet, překryvy, orientační upozornění nezletilým >8 h, úprava rozepsaného dne, odeslání a serverové zamčení. Transakční test s ROLLBACK: vlastní vložení/read-back, hodiny, navazující časy/překryvy, úprava/odeslání/zamčení, jiný žák nic, třídní jen docházkové RPC, vedoucí obsah. Nové tabulky 0. 115 cílených/regresních testů prošlo (dočasně vypnuta nepoužívaná canvas mimo projekt), automatické sestavení OK. Browser desktop/mobil se simulovanou žákovskou rolí a místními zápisy, read-back/úprava/odeslání/lock, bez přetečení a chyb; skutečná žákovská relace a ostré UI zápisy neověřeny.
- [ ] F3 školní prázdniny: čeká jednoznačné schválení samostatného úložiště/RPC školních dnů; české svátky a čistá logika fungují, skutečná školní volna nejsou propojena.
- [ ] F4 fotky/přílohy: čeká schválení nových politik na existující storage.objects; žádný bucket/upload/náhradní veřejné úložiště nevytvořen.
- [ ] F4 potvrzení provozovnou: čeká povolení účtů F2b; potvrzení se neobchází školou, odeslané týdny zůstávají zamčené.
- [ ] F4 serverová kontrola dnů turnusu/školního volna a změna pracoviště v průběhu týdne: čeká řešení školních dnů a potvrzení navazujícího modelu. Server nyní kontroluje aktivní F1 praxi, platné přiřazení a překryvy, ne kalendář F3.
- Drobné SQL F4: 0110 změna read helperu na VOLATILE po selhání INSERT RETURNING nepomohla; 0111 vrátila původní STABLE. Vyřešeno klientským UUID + INSERT bez RETURNING + samostatný autorizovaný SELECT, transakční test prošel. Podmínky RLS/GRANT beze změny. Rollbacky a rizika v plánu.
- Bez nasazení, změn AGENTS.md, existujících dat/RLS a anon práv. Každý dokončený bod samostatný commit.

## Digitální deník – fáze 2 (4. 12. 2026)
- [x] Plán a SQL před spuštěním: firmy, pracoviště, historie kontaktů, dohody a pozvánky; F2b jen návrh.
- [x] Migrace 0106 pouze nových tabulek/funkcí, oddělení škol a oborů, demo blokace, bez anon/DELETE.
- [x] RLS testy po schválení dočasných F1 INSERTů: vlastní/cizí obor a škola, vedení, třídní, demo; vše vráceno, F2 tabulky 0, Tynin řádek 1 ponechán.
- [x] Seznam pro správce v deníku a škole, import s náhledem, příprava/kopírování pozvánek dokončeny.
- [x] Testy, automatické sestavení a přihlášený prohlížeč s místními simulovanými zápisy; bez nasazení a změn AGENTS.md. Neověřené ostré UI zápisy a limity tokenu 10/h zůstávají popsané.

## Digitální deník – fáze 1 (4. 12. 2026)
- [x] Ověřeny role teacher (162) a school_admin (3), obě existují v enumu; nové tabulky/funkce před migrací neexistovaly.
- [x] Schválené SQL z 1c40c802 aplikováno jako 0103 pouze se dvěma změnami seznamu šesti oborů (významová shoda ověřena; bílé znaky bez vlivu).
- [x] Čtecí kontrola struktury, CHECKů, indexů, triggerů, RLS, demo politik a oprávnění funkcí/tabulek.
- [x] Test vložení období v transakci selhal: practice_class_rows_validate odkazuje na NEW.student_id i pro class_practice_periods, kde sloupec není (42703). Testovací zápisy vráceny; všech pět tabulek má potvrzeno 0 řádků.
- [x] Schválená migrace 0104 rozdělila validaci období a žákovských výjimek, odebrala jejich API EXECUTE, authenticated DELETE na school_staff_roles a anon práva pěti tabulek; ostatní RLS a service_role práva beze změny. Rollback plánu doplněn o novou funkci.
- [x] Transakční testy: platné období a výjimka projdou; období bez oboru a výjimka nečlena selžou; změny school_id, user_id, role_kind, class_id, field_key, valid_from, granted_by, created_at selžou; valid_to lze ukončit. Testovací zápisy vráceny.
- [x] Migrace 0105 přidala pouze NEW.id/OLD.id do kontroly neměnnosti. Opakované transakční testy včetně ID prošly, všech pět tabulek má 0 řádků.
- [x] První fáze obrazovek: Moduly u školy, Lidé a práva (obory, období, přiřazení/historie bez mazání), učitelská dlaždice z RPC a přehled období. Žákovský a rodičovský přehled beze změny.
- [x] 42 cílených testů včetně pravidel/dlaždice a regresí původního přehledu/školy; výchozí jsdom blokuje chybějící canvas.node, testy prošly s dočasným vynecháním volitelného canvas mimo projekt. Automatické sestavení OK.
- [x] Přihlášený prohlížeč: skutečná škola/role, formuláře s místními testovacími odpověďmi a blokovanými DB zápisy; obor, období, třídní/vedoucí, ukončení historie, dlaždice/deník, aktivní/naplánovaný/vypršelý modul, neplatný rozsah, chyba/retry; desktop a mobil 390 px, panel 358 px, bez chyb stránky. Ostré UI zápisy a RLS jako samostatný učitel/vedoucí neověřeny kvůli požadavku ponechat tabulky prázdné.
- Závěrečná kontrola 16:46: po transakčním testu bylo všech pět tabulek prázdných, později přibylo jedno přiřazení třídního s platností do 2027-06-30, vytvořené 16:44:29. Neodpovídá testovacím datům (jiná třída/uživatel/platnost); nebylo změněno ani smazáno. Ostatní čtyři tabulky mají 0 řádků. Další drobné SQL opravy nebyly potřeba.
- Bez nasazení a změn AGENTS.md. Širší schválení drobných SQL oprav se vztahuje jen na fázi 1 a nemění RLS, GRANT/REVOKE ani existující data.

## Školní dny – pouze etapa 1 (3. 12. 2026)
- [x] Samostatná čistá logika rozsahu, priorit, členství a pražského času; české svátky a návrhy školního roku.
- [x] 50 unit testů ve 2 souborech prošlo v čistém Node prostředí (dočasná konfigurace mimo projekt; výchozí jsdom blokuje chybějící canvas.node); automatické sestavení OK. SQL/RLS pouze návrh v odpovědi.
- Bez UI, zapojení do existujících funkcí, DB změn, AGENTS.md a nasazení; jednotlivé žákovské výjimky až později, nyní ručně.

## Dokončení lekce – upřesnění 2. 12. 2026
- [x] Čtením ověřit hlášku, cizí klíče, oprávnění obou existujících tabulek a data za 48 hodin.
- [x] Směrovat zápis i načítání podle zdroje lekce; nehlásit uložené aktivity bez důkazu, umožnit opakování a ověřit duplicitu.
- [x] 27 cílených testů; skutečná žákovská stránka s maketou v 390×844, 820×1180, 1280×800: povinný kvíz 0/1 → uložený výsledek → chyba 23503 → opakování → správná tabulka → reload, pro oba druhy lekcí, bez síťových zápisů a chyb stránky; automatické typy/sestavení OK.
- [x] Čtením zkontrolovány všechny přehledy a relevantní serverové funkce; podrobný výsledek a přesný návrh SQL/rollback pouze v `docs/dokonceni-lekce-diagnostika-2026-12-02.md`.
- [ ] Navazující odznak kurzu, serverové statistiky, rodičovské čtení učitelských dokončení a parity XP čekají na samostatné schválení popsaného SQL; samotné dokončení lekce SQL nepotřebuje. Bez nasazení, DB/RLS/SQL a změny AGENTS.md; konkrétní zařízení a ostrý INSERT neověřeny.

## Zpětná vazba k úkolům (1. 12. 2026)
- [x] Odkazy starých i nových upozornění, výchozí upozornění hromadného komentáře, počet příjemců; chyby zůstávají viditelné a nejsou přepsané úspěchovým toastem.
- [x] Zpětná vazba nejnovějšího hodnoceného pokusu nad úkolem včetně rozpracovaných; trvalý štítek při existující zpětné vazbě v Moje úlohy i předmětu. Interní reviewed značka žákovi neslibuje zkontrolování.
- [x] 86 cílených testů a prohlížeč s maketami 1280×800/390×844: komentář → upozornění → starý odkaz → karta pokusu 1 při rozpracovaném pokusu 2, emoji pokusu 2, štítek a chyba. Žádné externí požadavky ani zápisy do DB; automatické sestavení OK.
- Neověřeno: ostré doručení v aplikaci/e-mailem, skutečné přihlášení žáka a skupinové odevzdání; předmět ověřen čtením kódu, nikoli prohlížečem. Samostatná kontrola typů se podle pravidel prostředí nespouštěla. Bez nasazení, DB/RLS/SQL a AGENTS.md.

## Vstup souborů – schválené etapy 0 a 1 (28. 11. 2026)
- [x] Etapa 0: lokální Office čtení, české chyby, OCR 20 000 znaků/ukončení, zachování AI 402/429, bezpečné logy; testy a samostatný commit 89d63028.
- [x] Etapa 1: šest vstupů sjednotit přes SourceInput/přípravu JPEG, smíšené dávky a stávající limity; odmítnout audio/video v AI bez změn příloh.
- [x] Cílené testy a prohlížeč 390×844/1280×720 s maketami bez ostrých zápisů: šest vstupů, HEIC→JPEG, smíšené dávky, kontrola přepisu, české chyby a opakování. Skutečné AI a úložiště bez nasazení neověřeny.
- Etapy 2–4 jen návrh; bez SQL/RLS/bucket změn, AGENTS.md a nasazení.

## Akademie – celková revize (26. 11. 2026)
- [x] Čtecí kontrola kurzů, devíti modulů učitelského úvodu a současného ovládání.
- [x] Připravit plán obsahu, skutečných snímků, vzhledu a nových modulů.
- [x] Hledání bez diakritiky, pokračování prvním nedokončeným modulem, předchozí/další, mobilní výběr a sbalitelné filtry, zvětšení celého obrázku, vykání a čitelné chyby; hlavička nezakrývá Akademii.
- [x] Úplné návrhy 9 učitelských + 7 navazujících modulů a revize dalších kurzů v `.lovable/reviews/academy-content.md`; žádné obsahové zápisy.
- [x] 12 cílených testů a automatické sestavení OK; přihlášený kurz na 1547/390 px, skutečné pokračování u kurzu s 1/4, navigace, obrázek+Escape+fokus; 0 chyb stránky a žádné zápisy do Akademie. Globální zápisy při následné návštěvě Studia zablokovány.
- [ ] Doplnění/nahrání 9 snímků čeká na bezpečné ukázkové stavy a samostatné schválení nahrávání; existující obrázek funguje, ale lišta je zastaralá. Lokálně pořízen prázdný návrh Studia a mobilní hlavička administrátora, nikoli hotová sada učitelských snímků.
- [x] Navazující kurz „Bezli v každodenní výuce — pro učitele" založen jako koncept (7 modulů); zveřejnění čeká na pokyn

## Demo – uložení práce a připomínky (schváleno etapy 1–2, termín 25. 11.)
- [x] (1) migrace a RPC – finální SQL ukázat před spuštěním
- [x] (2) demo-save-contact + dialog + odpočet + export
- [x] (3) demo-expiry-reminders + demo-unsubscribe + plán úlohy
- [x] (4) testy, dokumentace, celá sada
- Etapy 3 a 4 jen návrh. Čeká na nasazení: funkce + vytvoření plánované úlohy (pokyn Tyny).

## Poptávky licencí – jen plán (bez změn)
- [x] Plán `.lovable/plan/poptavky-licence-ulozeni-admin-2026-11-19.md`

## Datumové řazení úloh a materiálů
- [x] Projití učitelských i žákovských seznamů; strukturální pořadí, kalendář, termíny a žebříčky zůstaly beze změny.
- [x] Listy v lekci a fronta „Ke kontrole“ nyní od nejnovějšího; ostatní datumové seznamy zachovávají směr a shodná data řadí podle ID. Bez DB/RLS a nasazení.
- [x] 40 cílených testů prošlo; celá sada 1113/1120, sedm starších nesouvisejících chyb. Typy a build OK.
- Neověřeno vizuálně v učitelském účtu: administrátorský náhled se přesměroval na úvod. Explicitní ruční volba „od nejstaršího“ v katalogu učebnic zůstala zachována.

## Učím se – více fotografií
- [x] Galerie do šesti fotek, samostatný foťák, sekvenční přepis, pořadí/odebrání/opakování a úklid náhledů bez DB či nasazení.
- [x] Mock testy dávek a potvrzení, regrese procvičování; typy a build OK. Přihlášená stránka při 390 px: dvě fotky, mock OCR, pořadí/odebrání/potvrzení bez posunu a bez zápisů ověřeny.
- Neověřeno: živé AI, nativní galerie iOS/Android a HEIC; nic nenasazeno.


## Více fotografií – diagnostika a oprava
- [x] Rozšířená kontrola: Z materiálu, herní pozadí, knihovna a přetažení/schránka lekce; opraveny nalezené ztráty a chyby. 247 testů / 49 souborů, typy a build OK; dvě fotky Z materiálu při 390 px bez AI a bez posunu ověřeny.
- [x] Prověřit portfolio, galerie/prezentace, úkoly, avatary, listy a sešit; opravit dávkové zpracování.
- [x] 246 testů / 47 souborů, typy a build OK; portfolio při 390 px i skutečné uložení/načtení dvou fotek ověřeno, vlastní test uklizen. Bez DB/RLS a nasazení.
- Neověřeno: nativní galerie iOS/Android a skutečné uložení dávky mimo portfolio. Samostatný obrázkový blok a obrázek položky listu zůstávají jednosouborové; více obrázků patří do galerie.

## Učím se – fotografie jako zdroj (schválené kroky 0–3)
- [x] Krok 0: izolace posledních výsledků žáka v `ai-practice-rag` a test obtížnosti.
- [x] Krok 1: lokální příprava fotografie, mobilní výběr, soukromí a náhled bez AI.
- [x] Krok 2: specializovaný AI přepis a povinná kontrola textu žákem; bez nasazení.
- [x] Krok 3: potvrzený text jako `photo` ve stávajícím procvičování a regrese.
- Čeká na samostatný pokyn: nasazení `extract-practice-photo-text` a živý test s fotkou; model `google/gemini-2.5-flash` je dostupný, ale zastaralý, uživatelka byla dotázána na případnou změnu.

## Demo – únik obsahu skutečných učitelů (schváleno, etapy 1–3)
- [x] Etapa 1: demo_iso_strict na worksheets (0083)
- [x] Etapa 2: demo_iso_strict na teacher_presentations a teacher_textbooks (0084)
- [x] Etapa 3: demo_guard_update/delete na lessons (0085)
- Neověřeno: skutečné přihlášení demo účtem (ověřeno jen přepočtem pravidla nad daty)

## Časovač a „Spustit“ u živých aktivit – čeká na schválení plánu
- [ ] Plán připraven, neimplementovat bez „schvaluji“

## Přiložení pracovních listů – dvě schválené opravy
- [x] Štítky a potvrzené zveřejnění nezveřejněných listů ve formuláři
- [x] Přidání do existující úlohy a varování před duplicitním novým zadáním
- [x] Čtecí diagnostika, cílené testy a kontrola 390 px; bez DB/RLS, edge funkcí, deploye a mazání
- Neověřeno: původní stav před zveřejněním a skutečný zápis/čtení žákem; ověřování zápisů pouze místní simulací, data učitelky nedotčena.

## Aktivity z vlastních lekcí – schválené etapy 1+2
- [x] Sdílené okno: vlastní lekce → část → typ/počet → upravit návrh → vložit koncept
- [x] Rychlá hra, Moje aktivity a editor pracovního listu; zdroj v existujícím JSON
- [x] Testy vlastnictví, textových limitů, metadat, chyb a konceptů; kontrola 390 px s místním testovacím návrhem
- Neověřeno: skutečné AI a uložení/žákovské čtení (účet nemá vlastní lekce; žádná testovací data v DB nevytvářena).
- Bez DB/RLS, edge funkcí a nasazení; obtížnost, otevřené otázky a upozornění na změnu lekce nyní nedělat

## Hodnocení úkolů – etapy 1+2 (schváleno) – HOTOVO
- [x] Etapa 1: stránka „Ke kontrole“ (/ucitel/ke-kontrole) – seznam, filtry, hledání žáka, Další/Předchozí + klávesy J/K, bodování stávajícím mechanismem
- [x] Etapa 2: hromadné akce (zkontrolováno, společný komentář, šablony), potvrzení, „Upozornit žáky“ výchozí vypnuté, „Vrátit zpět“ (undo); score/status se nemění
- [x] Odkaz z dashboardu (dlaždice „Ke kontrole“) a z nabídky v záhlaví
- [x] Testy (13 nových, 24 cílených), typy, build, mobil 390 px bez posunu

## Pracovní list: Postup podle metody + Příklady z praxe (etapy 1–3 schváleny) – HOTOVO
- [x] Etapa 1: nový typ `method_steps` (fáze max 8, výchozí 0 b., bodovaná fáze = ruční hodnocení jako open_answer), editor, přehrávač, tisk/PDF, offline export
- [x] Etapa 2: dialog „Přidat část → Postup podle metody“ – katalog metod (steps_json) + jedním klikem z posledního Návrhu podle metody
- [x] Etapa 3: nový typ `practice_examples` (ruční; nadpis, situace, volitelná otázka, volitelné body); AI tlačítko NEZOBRAZOVAT
- [x] Testy (14 nových, 34 cílených), typy, build; dialog ověřen v prohlížeči; vložený blok v prohlížeči neověřen (vyžadovalo by zápis do cizího listu)
- Etapa 4 (AI návrhy příkladů, edge funkce) NESCHVÁLENA – nedělat

## Generovaná prezentace – schválené kroky 1+2
- [x] Krok 1: čitelnost generovaných snímků a A+/A− na učitelské i projektorové obrazovce; testy a samostatný commit.
- [x] Krok 2: kopie „Uložit jako moji prezentaci“, automatické `lockedFromLesson`, obnovení snímku z učebnice; testy a samostatný commit.
- [x] Závěrečná kontrola obou commitů; bez migrací, kroku 3 a nasazení. V prohlížeči ověřena samostatná kopie i obousměrná synchronizace písma; samostatná vizuální kontrola obnovy snímku se nepodařila.

## Pracovní list – přímá úprava textu (schválené kroky 2+3)
- [x] Krok 2: možnosti ABCD, tvrzení pravda/nepravda přes prompt, callout, image_text a flow_steps; samostatný commit.
- [x] Krok 3: pevné buňky tabulky přes sdílenou logiku, žákovská vyplnění beze změny; samostatný commit.
- Bez DB, migrací, formátování textu a nasazení; regrese celé sady pracovních listů.

## Bezpečnostní sken – avatar_profiles a subjects (schváleno)
- [x] Před migrací ověřit všechna zobrazení cizích avatarů, vazby her/zpráv/tříd/skupin a zástupnou ikonu.
- [x] Ověřit čtení předmětů přes cizí a sdílený obsah; zdokumentovat dopad na budoucí školní předměty.
- [x] Aplikovat pouze schválená SELECT pravidla a pomocnou funkci `can_see_avatar`; bez simulace rolí a bez nasazení.
- [x] Spustit bezpečnostní sken, ověřit zbývající nálezy a typy; dva kritické nálezy odstraněny.
- [ ] Uživatelka: vlastní simulace rolí v transakci; agent ji podle pokynu neprováděl.

## Pozdější etapy (NESCHVÁLENO – nedělat)
- Etapa 3: stupnice/známky, převodní tabulka, zobrazení žákovi po „zkontrolováno“
- Etapa 4: vrácení k přepracování, známka rodiči (DB, samostatné schválení)

## Výběr lekcí jako zdroje (19. 11.)
- [x] Diagnostika na datech Tyny
- [x] Sdílené načítání lekcí a napojení výběrů lekcí pro AI a hry
- [x] Prázdný stav, seskupení, bez tichého ořezu, testy, 390 px

## Studio – etapy 0 a 1 (schváleno Tynou)
- [x] Etapa 0: jednotný vstup zdrojů (text, soubory, galerie, foťák, odkaz, lekce), funkce fetch-source-url, průvodce aktivit bez tichého ořezu; „Vytvořit z lekce“ už opraveno dříve.
- [x] Etapa 1: Aktivita z vlastního materiálu – AI návrh sady smíšených kroků, zaškrtnutí a úprava (čas, body, obrázek, vysvětlení, obsah), vložení až po potvrzení.
- Neověřeno: živá AI, načítání skutečných webů, prohlížeč 390 px (přihlášení se přesměrovalo), telefony. Nenasazeno.
- Etapa 2 (vložení sady do lekce a tisk) – neimplementováno; samostatná kola a menu Studio jsou v dalších etapách.

## Studio – etapa 3: samostatná kola (schváleno)
- [x] Opraven limit AI kroků a samostatná volba/limit hotových aktivit z lekce; etapa 2 neprovedena.
- [x] Jednotný model samostatného kola, volba rozpadu pro staré sady, čas a souhrn sady.
- [x] Telefonní hráč, projektor, průběh hotovo, řešení a hromadné výsledky.
- [x] Serverové bodování podílu, týmy a bezpečné chování režimů Závod/Krádež.
- [x] 128 logických/regresních + 4 komponentové testy, typy a build; celá sada 1345/1352 se 7 staršími nesouvisejícími chybami. Bez migrace a nasazení.
- Neověřeno: ostrá serverová funkce, hra se dvěma telefony, skutečný projektor a zátěž. Stará sada „Hovězí maso“ zůstává při přímém spuštění historicky rozložená; nové kolo se u ní volí v sestavovači.

## Živá hra – barvy Pravda/Nepravda
- [x] Sdílené rozpoznání přesných dvou možností; Pravda modrá, Nepravda červená, ostatní MCQ a data beze změny.
- [x] Projektor, telefon, učitel, výsledky a stará cesta /hra; text a tvary zachovat.
- [x] 9 rozšířených testů + 46 regresí, typy a build. Bez DB a nasazení; reálný projektor a telefon vizuálně neověřeny.

## Demo kontakt – D−0, pražská půlnoc a závěrečný e-mail
- [x] Ověřena jednorázová nepovinná nabídka až po prvním vlastním obsahu; ruční otevření zůstává dostupné.
- [x] Texty D−0 a „dnes o půlnoci“; schválený souhlas v2 pro nové kontakty, uložené v1 beze změny a bez závěrečné zprávy.
- [x] Připraven závěrečný e-mail pouze pro souhlas v2, po úklidu, jediný pokus a výmaz kontaktu i starých demo logů.
- [x] Schválené SQL `supabase/proposals/demo_d0_final_notice.sql` aplikováno 21. 11. jako `0096_demo_d0_final_notice`; předem ověřena shoda `demo_purge_pair` kromě podmíněného kontaktu v2.
- [x] Čtecí kontrola: všech 5 požadovaných funkcí a `demo_purge_pair` existují, 10 dem má platný budoucí termín, 0 kandidátů a 0 předčasných kandidátů úklidu; žádné demo nebylo smazáno.
- [x] 45 aktuálních cílených testů v 6 souborech a automatický build prošly; letní/zimní přepočet ověřen čtecím dotazem. Bez odeslání e-mailů a nasazení.
- [x] Schválené znění v2, rozlišení připomínek v1/v2, dialog a zásady.
- [ ] Po nasazení funkcí a samostatném schválení aplikovat cron návrh: připomínky 05:00 UTC, úklid 04:00 UTC. Návrh zatím NEAPLIKOVÁN; živý úklid zůstal 03:00 UTC.
- Neověřeno: přímé spuštění servisních/auth RPC čtecím účtem (oprávnění záměrně beze změny), skutečné odeslání, doručení, cron a úklid.

## Demo – plán ochrany a limitů
- [x] Plán uložen (`.lovable/plan.md`); nic neimplementováno.

## Demo pruh – sbalení a čipy limitů
- [x] Sbalení na 5px proužek + záložka „Demo", paměť v localStorage, vynucené rozbalení ≤ 3 dny / vyčerpaný limit / po prodloužení; skryto při tisku.
- [x] Čipy z `get_my_demo_limits()`, hláška po 429 z jakékoli AI funkce (centrální sledování jen u dema).
- Čeká na schválení: SQL `supabase/proposals/demo_my_limits_rpc.sql` (bez něj se čipy nezobrazí, hláška po 429 funguje).

## Žákovský přehled – etapa 1 (schváleno)
- [x] Ověřeno: Dnes už načítá všechny hodiny dne včetně proběhlých; upraveno jen zobrazení, ikony a aktuální hodina.
- [x] Čtvercový avatar 96 px/radius 8 px jen na přehledu; 6 hlavních a 6 kompaktních dlaždic, původní cesty, počty z existujících dat, profil a widgety zachovány.
- [x] 17 cílených testů v 6 souborech a typy prošly; build OK. Živý náhled na desktopu, 390 px a 360 px bez vodorovného posunu; dyslexie, řádkování, reduced motion, Space/Enter a shoda počtu úloh ověřeny.
- „Moje předměty“ záměrně bez dlaždice: žákovská seznamová stránka neexistuje. Navržen jednoduchý seznam z dostupných učebnic/rozvrhu k samostatnému schválení.
- Neověřeno na reálné právě probíhající hodině (stav pokryt testem); skutečný iPhone Safari neověřen. Bez DB, SQL, edge funkcí a nasazení.
- Etapa 2 (cesta s denním cílem v Učím se) NESCHVÁLENA – nedělat.

## Učitelský přehled – etapa U1 (schváleno)
- [x] Sdílet komponentu dlaždic a tokeny se žákovským přehledem, bez dvou verzí.
- [x] Seskupit dlaždice, zachovat všechny cesty/role a omezit dnd-kit na přesuny uvnitř skupiny; migrace v1 → v2.
- [x] Dnes, široké dlaždice, Pro mě a profil; cílené testy, typy a živá kontrola mobilu.
- 41 cílených testů, typy a build OK; živě všech 16 cest, avatar 96 px/8 px, ikony 30 px, mobil 360 px bez posunu.
- Neověřeno živé tažení a lektor; skutečná právě probíhající hodina nebyla v účtu. Ke kontrole nemá dostupný počet. Bez DB, SQL, edge funkcí a nasazení.

## Sdílené dlaždice – vizuální doladění žák + U1
- [x] Kompaktní obsahové dlaždice 128 px, radius 16 px, auto-fit/dense a široká Učím se podle 420 px.
- [x] Přesné funkční barvy s minimální korekcí kontrastu, ikona/název/popisek pod sebou; druhá řada beze změny.
- [x] Testy, typy a screenshoty žáka i učitele při 1360/390 px. Bez DB, SQL, edge funkcí a nasazení.
- 30 testů, typy a build OK. Žák 1360 px: dvě plné řady, Rozvrh doplňuje druhou; 390 px: tři dvousloupcové řady. Učitel sdílí vzhled i funkční barvy, široké dlaždice vedle sebe.

## Žák – Moje předměty (etapa 1b)
- [x] Diagnostika stávajících čtení členství, předmětů, rozvrhu, úloh a jmen učitelů; jména učitelů žákovské RLS nepovoluje, karty proto ukazují jen třídu/skupinu.
- [x] Chráněná `/student/predmety`, karty tříd/skupin, prázdný stav a dlaždice přehledu; Rozvrh i nová stránka sdílí jedno čtení členství a slotů, staré cesty zachovány.
- [x] 21 cílených testů, typy a build OK; živě 24 karet, další hodiny/štítky, původní Rozvrh, 1360/360 px bez posunu a bez chyb stránky. Bez SQL, DB/RLS a nasazení; skutečný iPhone Safari neověřen.

## Žákovský přehled – dokončení a klikací úlohy (schváleno)
- [x] Hlavička se sérií a úrovní; Dnes s celým rozvrhem a datovými pilulkami; bez karty Nejbližší úkoly u žáka.
- [x] Po dlaždicích jen kompaktní Můj profil a Můj pokrok z existujících dat; ostatní zdroje ponechat mimo přehled.
- [x] Sdílená karta úlohy otevře detail klikem i Enter/Space; vnořené akce zůstanou samostatné v seznamu i předmětech.
- [x] 25 cílených testů, typy a build; živý přehled 1360/390 px, Enter v seznamu i předmětu, bez vodorovného posunu a chyb stránky. Bez DB, SQL, edge funkcí a nasazení.
- Denní cíle nemají existující datový zdroj, proto zůstal původní popisek Učím se. Živý účet neměl data pro pilulky Dnes; jejich stavy pokrývají testy. Skutečný iPhone Safari neověřen.

## Učím se – etapa 2, varianta D (schváleno)
- [x] Uvítací denní cíl z dokončeného procvičování, XP, série a zvládnutí témat z existujících dat.
- [x] Dnešní mise podle posledních/slabých lekcí a režimy podle záměru; zachovat kartičky, kvíz, shrnutí, chat i materiál.
- [x] Lidské názvy studijních technik s původním názvem jako nápovědou; beze změny spouštění a funkcí.
- [x] Moje cesta podle zvládnutí lekcí, mobilní vzhled, kontrast a reduced motion.
- [x] 62 testů, typy a build; živě 1360/390 px, kvíz, chat, techniky, skutečná data, bez přetečení a chyb. Bez DB, SQL, edge funkcí a nasazení.
- XP odměny misí nejsou přidány: dokončené procvičování dnes XP nepřipisuje a bezpečná serverová odměna by vyžadovala samostatnou změnu. Živé AI volání nebylo spuštěno; kartičky/shrnutí ověřují komponentové testy, chat bylo ověřeno pouze otevření.

## Ke kontrole – dávkové načtení příloh a poznámky
- [x] Přílohy všech zobrazených úkolů se načítají jedním dotazem; panel dostává poznámku i soubory všech členů skupinového odevzdání.
- [x] 18 cílených testů, typy a build prošly; živá obrazovka při 390 px ukázala přílohu i poznámku bez vodorovného posunu a chyb stránky. Bez SQL, změn oprávnění a nasazení.

## AI návrh hodnocení – etapy 1 a 2
- [x] Textový návrh v Ke kontrole a detailu úkolu ze zadání, odpovědi, poznámky, skóre a příloh; pouze předvyplnění bez AI příznaku.
- [x] Stejná funkce má oddělený strukturovaný režim bodů s validací maxima a zdůvodněním; původní portfolio a demo/429/402 chování beze změny.
- [x] 41 cílených testů, typy, Deno kontrola a build prošly; oba panely i body při 390 px s maketou AI, nula automatických zápisů a přetečení. Bez DB a nasazení.
- Neověřeno živé AI volání a ostrá funkce před nasazením; skutečné odevzdání ani notifikace nebyly změněny.

## Barevné nálady – etapy 0 a 1
- [x] Tokeny Bezli/Minimal/Natural, synchronní start a localStorage s resetem při odhlášení či změně uživatele; bez DB.
- [x] Sekce Vzhled ve společném profilu včetně dema, tři přístupné náhledy a okamžité přepnutí.
- [x] 48 testů, typy a build; kontrast všech dlaždic, nové texty AA, stavové/herní tokeny beze změny. Bezli zachovává dnešní baseline. Živě 390 px: klávesnice, reload, reset a nulový horizontální posun.
- Neověřeno na skutečných účtech všech rolí a v demu; sdílí stejnou profilovou kartu. Bez dalších nálad, tmavého režimu, SQL a nasazení.

## Barevné nálady – doplnění pěti palet
- [x] Přidat Cute, Ocean, Plum, Sunny a Calm do tokenů, náhledů, profilu a synchronního localStorage; neplatná hodnota = Bezli.
- [x] Ověřit kontrast všech osmi nálad, neměnnost stavových/herních barev, výběr/uložení a mobilní klávesnicové ovládání; bez DB a nasazení.
- 11 cílených testů prošlo; živě všech 8 voleb mezerníkem, uložení/reload, neplatná hodnota = Bezli, 2 sloupce při 390 px a 4 na desktopu, bez posunu a chyb stránky.

## Platformové bannery – limit 6 a načtení 9 (schváleno)
- [x] Nová migrace 0098 mění pouze `tg_banners_guard` (3 platformové limity 6) a `get_my_banners` (`LIMIT 9`); školní limit 3 a ostatní těla beze změny.
- [x] SELECT po aplikaci potvrdil nové hodnoty a zachované SECURITY DEFINER/STABLE/search_path; žádné změny tabulek, RLS, triggerů ani dat.
- [x] Obecná chybová hláška, test 6 a ověření 9 bannerů v kolotoči při 390 px; bez nasazení.
- 20 testů prošlo; živá maketa 9 bannerů má 9 teček a funkční devátou volbu, ovládání 344 px v panelu 358 px, bez vodorovného posunu a chyb stránky. Školní text limitu 3 zůstal beze změny.

## Učím se – název kvízu a vyhledávání lekcí
- [x] Přejmenovat „Zkus se z toho“ na „Vyzkoušej se z toho“ v dlaždici/aria i testech; Rychlý kvíz zůstává.
- [x] Sdílený combobox pro kartičky a shrnutí: hledání bez diakritiky v názvu/předmětu/učebnici, naposledy procvičované lekce první, prázdný stav, klávesnice a mobil 390 px; bez DB/RLS a nasazení.
- 9 testů prošlo; živě 22 lekcí, hledání 3 shody, přesný prázdný stav, šipky/Enter/Escape, výběr a maketované kartičky, min. dotykový cíl 50 px a nulový horizontální posun. Skutečná mobilní klávesnice ani ostré AI nebyly spuštěny.

## Sjednocení na SearchableSelect + audit dlouhých výběrů
- [x] LessonSearchCombobox odstraněn; StudyLessonActionDialog a StudentMethods používají přímo SearchableSelect při zachování cache, skeletonu a retry.
- [x] SearchableSelect má nepovinné skupiny, hledání v group/subtitle, připnutou první volbu, načítání/chybu, triggerLabel a stávající mobilní/klávesnicové chování; výchozí chování starých použití beze změny.
- [x] Kvíz, test, Můj materiál a Zedík nemají vlastní rozbalovací výběr lekce; používají poslední lekci nebo samostatný postup, proto se neměnily.
- [x] 65 testů prošlo; typy/build a živé dialogy při 390×500 prošly bez překrytí či vodorovného posunu. Skutečná mobilní klávesnice, ostré AI a spuštění procvičování neověřeny.
- [x] Audit 41 dalších souborů s prostým Select a potenciálně dlouhými datovými seznamy je předán pouze ke schválení; kandidáty nebyly přepsány. Odhady jsou rozsahy podle zdroje dat, ne přesné počty konkrétního účtu.

## Učím se – skupiny lekcí a delší výběry sešitů
- [x] Sdílený combobox v „Procvičit metodou“: „Bez konkrétní lekce“ vždy první, nadpisy předmětů i po filtrování, prázdné skupiny skryté.
- [x] Hledání bez diakritiky/velikosti v názvu lekce, učebnice i předmětu; vlastní posun a výška/otvírání podle visualViewport nad mobilní klávesnicí.
- [x] Sešit a stránka používají sdílený SearchableSelect až od 8 položek; kratší Select beze změny.
- [x] 36 cílených/regresních testů, typy i build prošly. Živě 22 lekcí ve 5 předmětech, filtry/prázdný stav, první volba a 390×500 bez překrytí či vodorovného posunu. Skutečná mobilní klávesnice a živých 9 sešitů/stránek neověřeny; bez DB a nasazení.

## Učím se – sdílená cache a rychlejší načtení lekcí
- [x] Sdílený react-query hook s userId, staleTime 5 min a gcTime 30 min; prefetch v „Učím se“ i na žákovském přehledu, stejná data používá i tahák.
- [x] Společný combobox i v „Procvičit metodou“, skeleton při prvním načtení, přesná chyba a funkční „Zkusit znovu“.
- [x] Nezávislé dotazy a vazby skupin/umístění běží souběžně; doplňování učebnic jen při potřebě, stejné RLS/publikace/seskupení a 22 dostupných lekcí v preview.
- [x] Test cache bez nových dotazů při druhém otevření, skeletonu a retry; typy a regrese. Preview před: 11 vln/22 dotazů a 1,48–1,50 s při každém otevření; po: 9 vln při prefetch, 0 dotazů a 0,46–0,68 s při otevření. Mobil 390 px bez horizontálního posunu, živá chyba i retry ověřeny; bez DB/SQL a nasazení.

## Učím se – přepínač předmětů a příprava na test
- [x] Cesta: všechny předměty, výchozí poslední předmět a bezpečné localStorage podle userId; fokus/scroll z dlaždice.
- [x] Řazení podle existujícího sort_order učebnice/tématu, jinak abecedně; Ostatní mají SearchableSelect vždy a dlouhé seznamy se rozbalují po 8.
- [x] Test: existující lesson_id/settings.lessons filtrované přes dostupné žákovské lekce; 10/15/20 minut a nejslabší lekce, jinak původní 5minutový fallback. Bez testu text „Žádný test na obzoru“.
- [x] 45 testů, typy/build a živá kontrola mobilu 390 px: 5 předmětů, uložení/reload, fokus, Ostatní se 7 lekcemi a 3 vyhledané shody, bez přetečení a chyb stránky. Ostré spuštění procvičování/AI neověřeno; bez DB/RLS/SQL a nasazení.

## Učím se – fallback názvu předmětu ze slugu
- [x] Chybějící label `textbook_subjects` nahrazuje pouze zobrazovací `practiceSubjectLabel`: 7 schválených českých názvů, katalogový label má přednost, neznámý slug se zpřehlední a „Ostatní“ je jen bez slugu. Bez zápisu do DB.
- [x] 28 testů mapování, `groupPracticeLessons`, overview, cache i domovských režimů a typy prošly. Živé preview při 390 px ukazuje samostatnou Administrativu, Adresy - úvod i Archivace a skartace písemností; bez vodorovného posunu a chyb stránky.
- Chybějící labely pro Tynu: `administrativa` → Administrativa; `informacni_a_komunikacni_technologie` → Informační a komunikační technologie; `maturitni_otazky` → Maturitní otázky; `ekonomika` → Ekonomika; `zaklady_prava` → Základy práva; `predmet_na_zkousku` → Předmět na zkoušku; `stolniceni` → Stolničení.

## Bezlai tutor – volný režim a RAG nad materiály žáka
- [x] Přejmenovat dlaždici na „Zeptej se Bezlai“ a oddělit výchozí kontextový režim od volného (`mode`), včetně úvodu a promptů; AI odhalení zůstane.
- [x] Ve volném režimu prohledat pouze zdroje čitelné JWT žáka, bez diakritiky, max 5 × 800 znaků, s názvy zdrojů, prázdným stavem a čitelnou chybou; demo limity beze změny.
- [x] Testy promptů, normalizace, RLS/token scopu, chyb a stávajících kontextových volání; roadmapa, bez SQL/nasazení.
- Prohledávají se nejvýše 80 nejnovějších publikovaných lekcí z každé lekceové tabulky a vlastní poznámky z max. 20 sešitů/100 stránek; dočasný text „Z materiálu“ se neukládá, proto jej zpětné hledání nezahrnuje. Nové SQL není potřeba.
- Původní kontrola: 25 cílených testů a typy prošly; preview při 390 px ověřilo režim, úvod a chybu hledání s maketou bez ostrého AI, bez vodorovného posunu a chyb stránky.

### Bezlai – dokončení po doplnění kreditů
- [x] Backendový test převeden na nativní Deno runner: 7/7 prošlo; 18 frontendových regresí a typy rovněž prošly. Bez nasazení.
- [x] Živé preview s JWT přihlášeného účtu a dočasným lokálním můstkem nad stejnými search/prompt moduly: „hovězího masa“ i „hovezi maso“ posílají `mode: free` a prázdný vynucený kontext; obě AI odpovědi citují „Hovězí maso“, žádná mediální výchova.
- „hovězího masa“: 5 úryvků – 2× Hovězí maso (800+800 znaků), Vykosťování a práce s masem v předběžné přípravě (800), Zvěřina (800), Skopové maso (800).
- „hovezi maso“: 5 úryvků – 2× Hovězí maso (800+798), Úvod maso (800), Vepřové maso (800), Skopové maso (799). Obsah úryvků se nezapisuje do logu ani roadmapy.
- [x] Kontextový režim živě v lekci i rozpracovaném úkolu: `mode: context`, původní úvod, odmítnutí přímé odpovědi a vodítko podle zadání; bez odevzdání či úpravy odpovědí.
- Ostrá nasazená funkce se záměrně nespustila ani nezměnila; lokální můstek pouze pro non-demo ověření použil skutečné RLS čtení a AI. Prázdný stav a označení obecné odpovědi kryjí backendové testy.
- [x] Návrh „Můj materiál“ ke schválení: výslovně opt-in uložení extrahovaného/potvrzeného textu pod vlastnictvím žáka s názvem, typem zdroje, verzí souhlasu a možností kdykoli text smazat; samostatná tabulka s owner-only RLS pro čtení i zápisy, demo omezení a kvóty. Bezlai by tyto řádky četla stále jen JWT žáka. Rozsah M (cca 1,5–2,5 dne): UI souhlasu/správy, migrace a RLS, napojení hledání, testy soukromí a mobilu. Žádné SQL navrženo ani aplikováno.

## Bezlai – dočasný materiál a shrnutí do výukových pomůcek (schváleno)
- [x] Sdílený vstup materiálu z procvičování pro volný režim: vlastní text, PDF/TXT, max. 6 fotek s kontrolou AI přepisu a stránka vlastního sešitu; jen paměť konverzace, limity a texty soukromí beze změny.
- [x] AI shrnutí konverzace do upravitelného pole; ručně potvrzené uložení do sešitu (včetně nového), portfolia nebo předání do procvičování, bez automatických zápisů. AI štítky a označení následné ruční úpravy jsou zachované.
- [x] Čitelné chyby s retry a bez ztráty textu, demo pravidla, klávesnice/ARIA/mobil 390 px, testy; bez DB/RLS/SQL a nasazení.
- Ověřeno: 104 frontendových a 9 backendových testů, typy/build; mobilní preview s mockovaným chatem a skutečnými zápisy/čtením `[TEST]` sešitu i portfolia, odkazy a předání do kartiček. Vlastní test data uklizena. Živá nasazená edge funkce, ostré AI, PDF/foto přepis a nativní mobilní galerie v tomto průchodu nebyly spuštěny.

## Bezlai – poctivé zdroje a ověření odpovědi (schváleno)
- [x] Oba prompty zakazují tvrzení o tréninku, knihách, webech a vymyšlené citace; otázka na původ odpovědi dostane pevné poctivé znění přímo ze serveru, bez AI.
- [x] Server vrací skutečně použité `sources` a `grounded`; aplikace pod každou vygenerovanou odpovědí ukazuje zelený zdrojový nebo žlutý obecný štítek s ikonou, textem a dostupnými odkazy na lekce/sešit.
- [x] Pevný návod „Jak si to ověřit“ v hlavičce a u obecné odpovědi, s existujícím hledáním lekcí a odkazy na sešity/Můj materiál; texty jsou v `bezlai-verification.ts`.
- [x] „Ověřit s učitelem“ používá stávající `messenger_contacts`, výběr z více učitelů a koncept pouze v `sessionStorage`; Zprávy otevřou existující konverzaci nebo kontrolovaný dialog nové, nikdy neodesílají samy. SQL není potřeba, demo tlačítko nemá.
- [x] Testy: 85 frontendových + 11 backendových, typy/build. Mobil 390 px ověřil zelený/žlutý štítek, návod, dva maketované kontakty a messenger s 0 POST zápisy a 0 chybami stránky; zelený odkaz otevřel skutečnou lekci. AI odpovědi v preview byly maketované, ostrá nasazená funkce se nespustila. Cílová stránka lekce má staré přetečení vlastní lišty nástrojů; nové obrazovky přetečení nemají.
- Jen návrh přísného režimu (neimplementováno): opt-in politika škola → třída/předmět, výchozí zůstane dnešní režim. Nová tabulka politik by držela `school_id`, volitelné `class_id`/`subject_id`, režim a autora změny; učitel by upravoval jen vlastní třídy/předměty pod pravidly školy, school_admin svou školu. Server by po JWT vyhodnotil nejpřísnější platnou politiku a povolené zdroje odvodil z existujících zařazení lekcí/učebnic třídy a školy; žákovy sešity by zůstaly owner-only. Čtení by stále šlo tokenem žáka přes RLS, bez service role; případný definer by vracel jen povolená ID, ne obsah. Vyžaduje samostatnou schválenou migraci, GRANT/RLS, UI nastavení a testy běžného i přísného režimu; odhad M/L, cca 2–4 dny. Bez této migrace se zdroje nedají spolehlivě omezit, proto se neskrývá za pouhý klientský filtr.

## Klikací karty učebnic – učitel a žák
- [x] Sjednotit otevření celé karty myší, Enterem i Mezerníkem bez spouštění z vnořených akcí.
- [x] Odstranit Detail z patky, zachovat kopírování kódu a menu; zalomit patku i dvouřádkový název.
- [x] Ověřit testy, typy a mobilní vzhled; bez DB, SQL, edge funkcí a nasazení.
- Živě při 390 px: 6 učitelských a 7 žákovských karet, bez vodorovného přetečení; kopírování a ⋮ nemění stránku, klik/Enter/Space otevírají detail, 0 chyb stránky. Skutečný iPhone Safari neověřen.

## Sdílené rozbalovací seznamy – rolování v dialozích
- [x] Reprodukováno v „Chci si to zapamatovat“: seznam 1 324/300 px se po wheel nepohnul (`scrollTop` 0 → 0). Příčinou byl portálový popover mimo povolenou posuvnou vrstvu dialogu.
- [x] `SearchableSelect`, SubjectPicker, témata ŠVP, výběr člena v pracovním úkolu a oba výběry publikace lekce používají `Popover modal`; výška, `overscroll-contain` a datové chování zůstávají beze změny. Radix Select už je ve výchozím stavu modální, proto zůstal beze změny. Informační popovery a seznamy mimo dialog se nemění.
- [x] Trvalý `e2e/popover_dialog_wheel.py` ověřil Shrnutí, Chci si to zapamatovat i Procvičit metodou: wheel 0 → 500 px, klik mimo, Escape jen popover, klávesnicový výběr a návrat fokusu. Dotyk při 390 px 0 → 135 px, bez vodorovného přetečení.
- [x] 12 souvisejících testů, typy, diff check a build prošly; nový lint problém nepřibyl (cílený lint hlásí jen dřívější `any`/Fast Refresh v legacy částech). Bez DB/RLS/SQL a nasazení.

## Náhled zadání a podklady AI u úkolů (schváleno, kroky 1–3)
- [x] 1) Žákovský náhled zadání (ikona oka v řádku, „Žákovský pohled“ v detailu), jen čtení, zkrácený výchozí stav.
- [x] 2) AI hodnocení dostává propojenou lekci (6 000 znaků) a materiály zadání (5 souborů / 8 MB / 15 MB) tokenem učitele jako podklad. Rubrika: k úkolu dnes není nijak navázaná – čte se jen `settings.criteria`; navázání rubriky vyžaduje volbu v editoru úkolu (bez SQL), ke schválení.
- [x] 3) Bezlai v úkolu: lekce + max. 2 textové materiály (PDF/TXT/DOCX) tokenem žáka, úryvky 5×800, štítky zdrojů.
- Ověřeno: testy, čtení tokenem učitele nad reálnými úkoly, mobil 390 px. Neověřeno: nasazené funkce a ostrá AI, čtení tokenem žáka (politika storage to povoluje přes `can_read_assignment_material`).
- [ ] 4) Vlastní podklad v CreateFromLessonDialog – NEDĚLAT (rozhodnutí Tyny).

## Interní Vyhodnocení žáka – schválené etapy 1 a 3
- [x] Etapa 1: čisté `evaluation.ts` sdílí pravidla nejlepších pokusů/aktivit a silných/slabých stránek; úkoly, aktivity, procvičování i mastery po lekcích/tématech, úkoly bez lekce pod předmětem, trend, počty podkladů a šablonový souhrn bez AI.
- [x] Panel jen ve `TeacherResults` a v detailu žáka ve `ClassResultsManager`; vlastní úkoly učitele a jejich příjemci, SearchableSelect, čtení přes stávající RLS. Žákovský ani rodičovský frontend se neměnil, export se nepřidal.
- [x] Etapa 3: dočasné AI „Co opakovat“ s 3–5 povolenými tématy, důvodem a existujícím procvičováním; kopírování/zavření, štítek AI, žádné uložení. Server ověřuje vlastnictví úkolu a příjemce tokenem učitele, demoAiGuard a serverovou bílou listinu témat; do AI jdou jen „Žák A“, předmět a čísla.
- [x] Nová data po datu návrhu ukážou „Data se změnila, navrhni znovu“ v rámci relace; nic se neukládá.
- Ověřeno: 21 frontendových testů, 5 Deno testů promptu, typová kontrola edge funkce, automatické sestavení a mobil 390 px se skutečnými čtecími daty. Maketované AI volání mělo 5 číselných témat bez jména/e-mailu/třídy/odpovědí, zobrazilo 3 návrhy a odkazy; detail žáka se otevřel a Escape jej zavřel, vodorovné přetečení 0 px. Neověřeno: ostrá AI a nasazená edge funkce (nenasazeno).
- Etapy 2 a 4 NEDĚLAT bez schválení SQL.

### Etapy 2 a 4 – pouze popis SQL ke schválení, NEAPLIKOVÁNO
- V budoucí migraci by vznikla append-only tabulka `teacher_student_evaluations`: `id`, `student_id`, `subject_id`, `scope_type` (class/group), `scope_id`, `author_id`, `kind` (conclusion/note), `text`, `source` (teacher/ai_draft/ai_edited), `data_snapshot`, `based_on_until`, `supersedes_id`, `created_at`. Oprava závěru = nový řádek s odkazem na předchozí verzi; učitelé nemají UPDATE ani DELETE. Poznámky učitele použijí `kind='note'` a vstoupí do dalšího AI konceptu jen po akci učitele.
- RLS by povolilo SELECT/INSERT jen přes jednu SECURITY DEFINER funkci `can_access_student_evaluation(scope_type, scope_id, subject_id)`, nyní pouze učiteli vlastnícímu úkol pro daného žáka/předmět/rozsah; INSERT navíc `author_id=auth.uid()`. Žák, rodič a anon nemají politiku. GRANT jen authenticated/service_role, RESTRICTIVE demo guard/izolace; případné GDPR smazání jen adminem.
- Budoucí třídní učitel/vedení se doplní jen do pomocné funkce (vedení např. read-only), bez přestavby tabulky a politik; případné skrytí poznámek by použilo `audience` s výchozím `subject_teacher`. Tento popis není migrace a nebyl proveden.

## Pracovní list z vlastního materiálu (21. 11. 2026)
- [x] Sdílený výběr „Z lekce / Vlastní materiál / Obojí“ (`LessonOrOwnSourcePicker`, `lesson-or-own-source.ts`) v editoru listu a v „Vytvořit z lekce“; materiál se neukládá, bez DB/RLS.
- [ ] Uložení materiálu k listu pro AI opravu – čeká na rozhodnutí Tyny.

## Vlastní materiál – formáty (doplnění)
- [x] PDF (skeny → „Zpracovat stránky jako fotky", max 6), DOCX/PPTX/XLSX/ODT/ODP čteny v prohlížeči, DOC heuristika, PPT/XLS/ODS/RTF rada „uložte jako…"
- [x] Odkazy: cloudové školní odkazy odmítnuty předem, české hlášky s návodem pro všechny kódy
- [x] Fotky s náhledem, limity zobrazeny předem, stav načítá se/hotovo/chyba
- [ ] Ruční průchod v náhledu s přihlášeným učitelem a ostrou AI (neověřeno)

## Editor prezentací – etapy 0 a 1 (plán prezentace-editor-canva-2026-11-21)
- [x] Etapa 0: knihovna her v „Přidat snímek“, jeden zdroj pravdy aktivity, AI aktivita podle typu, náhled aktivity na plátně, vložení do slidu, Z lekcí (vnořené, stránkování) + Ze Studia, spuštění jako Studio (rozložení kvízu, body, týmy, hlášení), varování před zavřením, testy toku
- [x] Etapa 1: Spustit v seznamu, horní lišta promítání (Předchozí/číslo/Další, klávesy), Nástroje do hodiny v každém promítání, úprava propojené prezentace přes kopii s odkazem na lekci
- [ ] Ruční průchod klikáním v editoru a živá hra s telefony (neověřeno)
- [ ] Etapy 2–5 čekají na zadání
- [x] Čitelnost karty aktivity na tmavých slidech, barvy aktivity s kontrolou kontrastu, editor prázdného kvízu/ankety, pravý panel vlastností, hlášky co chybí
- [ ] Jednotný editor aktivit – plán v .lovable/plan/jednotny-editor-aktivit-2026-11-21.md, čeká na schválení

## Etapa 2 – editor prezentací jako Canva
- [x] Rozdělit editor na menší moduly bez odebrání funkcí.
- [x] Horní lišta, čtyři záložky levého panelu a dostupné šablony.
- [x] Plátno s kontextovými akcemi, pravý panel vlastností a pás miniatur.
- [x] Dotykové ovládání a zmenšená okna.
- [x] Testy rozvržení a regresní testy editoru.
- [x] Proklikat hlavní tok v náhledu, zkontrolovat sestavení a commitnout.
- Ověřeno: 76 testů, typy a build; desktop 1440×900, tablet 1024 px včetně dnd a mobil 390 px. Vlastní [TEST] prezentace smazány; bez DB/RLS a nasazení.

## Jednotný editor aktivit – etapy 1–3
- [x] Kanonický ActivityModel a bezeztrátové adaptéry Studio / blok / slide.
- [x] Sdílený obsahový editor včetně prázdného kvízu, více otázek, mraku a textového obsahu herních typů.
- [x] Sdílený čas, body, jednotlivě/týmy, obrázek, vysvětlení a barvy ve Studiu, lekci i prezentaci.
- [x] Klikací průchod Studia a prezentace, uložení/znovuotevření, živá hra a PDF pokud dostupné.
- [x] Finální regresní testy, typy, build, úklid vlastních [TEST] dat a commit.
- Ověřeno: 214 testů, typy/build; Studio i prezentace uloženy a znovu otevřeny, PDF vizuálně čitelné, živá hra a otázka na telefonu. Odpověď žáka po vypršení limitu neověřena. Vlastní [TEST] data a hra odstraněny; bez DB/RLS a nasazení.

## Prezentace – etapa 3 a dokončení editoru aktivit
- [x] Seskupený katalog všech aktivit a dialog Vložit aktivitu se čtyřmi cestami, AI schválením a živým náhledem.
- [x] Výběr a bezeztrátové vložení více slidů z lekcí a vlastních prezentací.
- [x] Doplnit bezpečné specializované editory a tisk aktivity/slide.
- [x] Testy, klikací průchod včetně živé odpovědi a bodování, úklid [TEST] dat a commit.
- Ověřeno: typy, 291 souvisejících testů; skutečná AI z materiálu, kopie slidu mezi prezentacemi, PDF, živá odpověď, 100 % správně a 985 b. Vlastní [TEST] prezentace, hra, hráč i odpověď odstraněny; bez DB/RLS a nasazení.

## Prezentace – etapa 4: věrný import a export
- [x] PPTX: pozadí/motivy, textové styly, tvary, obrázky, pozice, skupiny a poznámky; záložní textový import při chybě.
- [x] PDF: stránky jako pozadí, volitelná upravitelná textová vrstva a srozumitelné limity.
- [x] PPTX export: slidy, prvky, aktivity, poznámky; společná nabídka PPTX/PDF/tisk.
- [x] Testy vzorových souborů, round-trip, 20slidová deka, editor a PDF, úklid [TEST] dat.
- [ ] Projekci importovaného slidu ověřit po úspěšném připojení testovacího hráče (v tomto průchodu zůstala v lobby).

## Prezentace – etapa 5: šablony a motivy
- [x] Jednáct živě náhledených upravitelných šablon slidů a tři nové Bezli sady; původní sady zachovány.
- [x] Bezli gradient, tmavý, světlý a krémově pruhovaný motiv; kontrast a barvy aktivit.
- [x] Vlastní slide/prezentace jako šablona v existujícím lokálním úložišti konkrétního učitele; bez DB/RLS.
- [x] Vložení za aktuální slide, potvrzení náhrady celé prezentace, historie a zachování obsahu.
- [x] Finální regresní testy, vizuální průchod, úklid [TEST] dat a commit.
- Ověřeno v přihlášeném náhledu: 11 šablon, 7 celých sad, nové motivy, kvíz, vlastní šablona, zrušení/potvrzení náhrady a uložení. Vlastní [TEST] prezentace odstraněny; bez DB/RLS a nasazení.

## Etapa 5 navazující: úspora místa a oprava importu PPTX
- [x] Kompaktní horní lišta a jedna kontextová lišta nad plátnem bez zalomení.
- [x] Užší sbalitelné panely s pamatovaným stavem; skrývací miniatury s navigací a autofitem.
- [x] PPTX pozadí ze slidu/layoutu/masteru (solidFill, blipFill, bgRef) a věrný přepočet písma/cap.
- [x] Testy, notebook 1366×768 a tablet 1024, vlastní 20slidový PPTX, úklid [TEST] dat a commit.
- Ověřeno 28 testů, typecheck a přihlášený průchod: 34 pt = 57 px, 12 plných a 8 obrázkových pozadí, poznámky, zaoblené tvary, jednořádková lišta, miniatury, trvalé volby a 44px dotyk. Plátno po sbalení 1081×608 px; tablet 964×542 px. Vlastní prezentace a importované obrázky odstraněny; bez DB/RLS a nasazení.

## Prezentace – viditelné a bezpečné ovládání slidů
- [x] Diagnostikovat neviditelné smazání v současné a starší verzi editoru.
- [x] Akce miniatur: smazat, duplikovat, přesunout, skrýt; kontext, dotyk, klávesy a vícenásobný výběr.
- [x] Smazání se Zpět, ochrana posledního slidu, potvrzení hromadného mazání, varování aktivity a koš při skrytých miniaturách.
- [x] Zachovat lessonRef a lokální změny až do uložení; testy, přihlášený průchod, úklid a commit.
- Smazání existovalo jako `deleteCurrentSlide`, ale až v sbaleném panelu „Další prvky a akce“; funkce vznikla při etapě 2 (`743e1de9`), nešlo o odstranění staršího tlačítka.
- Přesun drag-and-drop už se neukládá automaticky; všechny změny slidů čekají na Uložit. `lessonRef` se přenáší na první slide. Skryté slidy vynechává živá příprava.
- Ověřeno 34 testů, typecheck, build a přihlášený průchod: aktivita+Zpět, hromadná duplikace/mazání, zrušení/potvrzení 5 slidů, Delete, kontext, oba přesuny, skrytí, koš po sbalení, uložení/znovuotevření. Bez chyb prohlížeče; vlastní `[TEST]` data odstraněna.

## Promítání – rozvržení dialogů s QR kódem
- [x] Příčina: dlouhý nezalomený odkaz rozšířil automatickou mřížku obsahu z 334 na 628 px; dialog zůstal 384 px, takže popis i QR přetekly doprava.
- [x] Opravena minimální šířka mřížky a flex položek, mobilní okraje, zalamování popisu, centrovaný QR, truncate odkazu a pevné tlačítko kopírování.
- [x] Audit BezliStart, připojení do hry/live, sdílení a listů: další QR nejsou v tomto dialogu ani problémové mřížce; bez dalších změn.
- [x] Trvalý `e2e/remote_control_dialog_layout.py` měří hranice, zalomení, centrování a ellipsis při 1366/390 px; reálné přihlášené promítání při 1366 px, 17 regresních testů, typy a build prošly. Bez testovacích dat, DB/RLS, nasazení a AGENTS.md.

## Promítání – kompaktní lišta a poznámky vpravo
- [x] Zachovat všechny akce, swipe a klávesy; jedna 56px lišta, zvětšení v popoveru, čísla slidů pod plátnem a „Více“ pod 1280 px.
- [x] Plátno využívá okno; vpravo sbalitelné poznámky 320/336 px s pamatovanou volbou, autosave po 700 ms, čerstvým cíleným zápisem a náhledem dalšího slidu; mobilní výsuvný panel.
- [x] „Nástroje do hodiny“ a „Nástroje“ obsahovaly odlišné funkce; jsou sloučeny v jedné nabídce bez odebrání akce. Projektor/student poznámky nevykreslují.
- [x] 30 cílených/regresních testů, typy a build; přihlášený průchod 1366/390 px ověřil všechny akce, uložení/znovuotevření, trvalé sbalení, projektor a žákovský telefon bez poznámky či vodorovného přetečení. Vlastní [TEST] prezentace, relace a žák odstraněni; bez DB/RLS, nasazení a AGENTS.md.
- Fyzický telefon/tablet a nativní swipe nebyly spuštěny; dotykové cíle a mobilní panel ověřeny v Chromiu při 390 px.

## Prezentace – přechody mezi slidy a návrh animací prvků
- [x] Přechody na jednotlivých slidech: katalog, směr, délka, použití na všechny a zpětná kompatibilita.
- [x] Akce + a přechod mezi miniatury, existující cesty vložení a ovládání při skrytém pásu.
- [x] Projekce učitele i žáka, reduced motion, PPTX import/export a souhrn aproximací.
- [x] Cílené testy, přihlášený průchod, úklid vlastních [TEST] dat a commit; bez DB/RLS a nasazení.
- [x] Pouze návrh animací prvků uložen do `.lovable/plan/animace-prvku-2026-11-22.md`; neimplementován.
- Deset přechodů včetně cut; směr push/wipe, délka 0,2–2 s. Vstup patří na N+1, globální volba zůstala. Rozložené otázky animují jen první vstup.
- Ověřeno 188 souvisejících testů, typecheck a přihlášený průchod: + mezi slidy, všechny čtyři cesty vložení v testu, posun dolů 1,2 s, použít na všechny, uložit/znovu otevřít, kompaktní lišta, tablet 1024, PPTX XML. Projektor i telefon 1,2 s a reduced-motion `none`; slide 2/3 synchronizovaný; bez chyb prohlížeče.
- Vlastní `[TEST]` prezentace a všechny relace s týmž označením odstraněny. Nativní PowerPoint/LibreOffice a fyzický telefon nebyly spuštěny; některé efekty se v PPTX nahrazují nejbližší variantou a délka rychlostí fast/med/slow.

## Prezentace – přesný panel přechodů podle Canvy
- [x] Nahradit katalog přesnými 10 dlaždicemi ve 3 sloupcích, ikonami, zavřením a Bezli výběrem.
- [x] Implementovat circle/color/line/match/flow/stack/slice v editoru, projekci a telefonu; zachovat cut/fade/push a reduced motion.
- [x] Match & move pro shodné pojmenované prvky s fallbackem na prolnutí.
- [x] Rozšířit PPTX mapování a souhrn aproximací a doplnit testy.
- [x] Přihlášený průchod editoru ověřil všech 10 voleb, uložení a znovuotevření. Živá projekce/telefon zůstávají neověřené kvůli opakovanému vypršení testovací relace.
- [x] Odstraněno přesně 9 vlastních [TEST] prezentací a 4 relace; bez DB/RLS změn, nasazení a změny AGENTS.md. Část B zůstává jen plánem.

## Prezentace – animace prvků podle Canvy, etapy 1–3
- [x] Nejprve aktualizovat `.lovable/plan/animace-prvku-2026-11-22.md`, potom implementovat po krocích s testy.
- [x] Etapa 1: zpětně kompatibilní model, 10 základních presetů, editor/projekce/telefon a reduced motion.
- [x] Etapa 2: panel Animace se záložkami Strana a Text/Prvek, náhledy a Přehrát.
- [x] Etapa 3: Zobrazit při kliknutí, pořadí, bezpečné aktivity a zobrazení kvízu před časem.
- [ ] Etapy 4–5 jako další plán: všechny presety/balíčky stránek a PPTX import/export.
- [x] 51 cílených testů, typecheck, build, přihlášený živý průchod a úklid [TEST] dat; bez DB/RLS, nasazení a AGENTS.md.
- Živý průchod potvrdil skrytí/odhalení v projekci i telefonu, zachování prvního slidu, reduced-motion `none`, další slide a úklid. Editorovo plátno ověřují přímé testy; opakované vizuální spouštění bylo nestabilní kvůli načítání seznamu, ne kvůli chybě aplikace

## Dnešní hodina – kontrast inline editoru
- [x] Sdílené kontrastní varianty tlačítek pro barevný/gradientní podklad, včetně destruktivní akce a focus ringu.
- [x] Čitelný placeholder, hodnota a pozadí polí tématu a popisu; akce Přiřadit/Nový/Otevřít/Změnit na dnešní kartě.
- [x] Stejná obrysová varianta u Přesunout/Zrušit právě probíhající hodiny ve widgetu Dnes; žádný další inline editor tématu na gradientu.
- [x] 23 cílených testů, typy a build; screenshoty před psaním/po psaní a focus pod režimem Prohlížíš jako Učitel, simulovaných 8:55 pro widget Dnes, naměřené kontrasty AA. Oba formuláře zrušeny bez uložení; bez DB/RLS, nasazení a změny AGENTS.md.
- Aplikace nemá globální tmavý režim; vizuálně ověřena výchozí světlá nálada, ostatní nálady používají stejné semantické tokeny.

## Editor avatara – odstranění novinek
- [x] Příčina: `user_avatar_items.is_new` má výchozí true a `sync_avatar_unlocks` vloží novému uživateli všechny výchozí položky; bez seen tabulky/localStorage se vše ukázalo jako novinka.
- [x] Odstraněny štítky NOVÉ, fronta dialogů Nová položka odemčena, červená tečka, čtení fronty a zápisy is_new=false; vlastnictví, oblíbené, odemykání, položky/obrázky, administrace a počáteční vytvoření avatara zachovány.
- [x] 5 testů: nový uživatel se všemi is_new=true bez novinek, oblíbené beze změny is_new, bublina bez dotazu na novinky a původní tvary; skutečný nový účet nebyl vytvořen kvůli zákazu zápisů.
- [x] Typy a build OK; náhled Prohlížíš jako Učitel bez dialogu/štítků/tečky, kategorie a filtry fungují, žádný zápis do avatarových tabulek, žádné chyby prohlížeče.
- [x] Commit do main; bez DB/RLS/SQL změn, nasazení a změny AGENTS.md.. Fyzický telefon, vlastní tempo a nativní PPTX animace neověřeny.

## Úvodní stránka – editace pouze z administrace
- [x] Odebráno plovoucí „Upravit stránku“ z běžné veřejné adresy `/`.
- [x] Adminům přidán vstup „Upravit úvodní stránku“ v administraci a chráněné automatické zapnutí editace.
- [x] Zachováno `realRole === "admin"`; ukončení nabízí návrat do administrace. Ověřeny 4 testy admin/učitel/veřejnost, typy a přihlášený průchod bez chyb stránky; bez DB/RLS, nasazení a AGENTS.md.
- [x] Hromadný převod úkolů s listem na materiál + vrácení zpět + žákovský štítek

## Mobilní zvoneček upozornění
- [x] Zvoneček v mobilní hlavičce, seznam v šířce obrazovky, řádek Upozornění v menu, testy a ověření 360/390 px.

## Obnova a změna hesla – čitelné chyby
- [x] Rozlišeny `weak_password`, `invalid_token` a ostatní chyby; FunctionsHttpError se čte z `context.json()`, formulář zůstává vyplněný a token se spotřebuje až po úspěchu.
- [x] Jednotná kontrola min. 8 znaků a 38 běžných hesel v obou obnovách, registraci a profilu; české chyby i pro školní import a administrátorský reset.
- [x] 10 frontendových a 4 Deno testy; prohlížeč při 390 px ověřil weak_password, invalid_token, úspěch → /auth a lokální odmítnutí bez serveru, 0 chyb stránky. Build OK; bez DB/RLS/SQL, nasazení a AGENTS.md.
- Neověřeno: skutečná změna hesla a ostrá edge funkce (záměrně nenasazeno a nevoláno); hostované nastavení minimální délky nástroje jen pro čtení neposkytují, aplikace nyní jednotně vyžaduje 8 znaků.

## Žákovské přílohy – zpětné otevření
- [x] Detail úkolu: otevření přílohy na vyžádání přes krátkodobý odkaz i po odevzdání; mazání jen při úpravách.
- [x] Cílené testy otevření, read-only režimu a chyby; kontrola dalších náhledů bez změn databáze či nasazení.
- 10 testů a typy prošly. Rychlý náhled, časová osa i sešit portfolia už přílohy otevírají; jejich chování zůstalo beze změny. Skutečný soubor ve storage a blokování vyskakovacího okna prohlížečem nebyly ověřeny.

## Promítání aktivit – skrytí správných odpovědí před odhalením
- [x] `ActivitySpecPreview.revealAnswers` a `SlideCanvas.showCorrectAnswers` mají bezpečné výchozí false; povoleno jen v editoru a soukromých učitelských náhledech.
- [x] Opraveny MCQ, pravda/nepravda i nalezené úniky správných dvojic a pořadí; projekce, zrcadlené plátno učitele a žák mají explicitně false.
- [x] Audit: ActivityTaskPreview a samostatná kola odhalují podle stavu výsledků; QuizActivity, TrueFalseActivity, stará cesta /hra a LessonBlockRenderer až po odpovědi/kontrole. Učitelský panel Zadání a řešení zachován.
- [x] 49 cílených testů (7 nových včetně skutečných komponent ProjectorSlideView a StudentGamePlay), typy a diff check prošly; bez DB/RLS/SQL, živé relace, zápisů a nasazení.
- Neověřeno vizuálně na fyzickém projektoru/telefonu; ověření je komponentové v jsdom, bez vytváření či úpravy živých dat.

## Sešit – černá hlavní plocha na Androidu
- [x] Odstraněno `desynchronized`; bílý papír a průhledné canvas vrstvy, vadná vrstva se při ztrátě kontextu skryje.
- [x] Bitmapa omezená na 4096 px na stranu a 8 milionů pixelů bez změny CSS rozměrů/souřadnic; hlavní stránka i miniatura se po obnově kontextu překreslí.
- [x] Prověřeny styly pozadí, chyby podepsaných obrázků, guma, žákovský digitální list, PDF a portfolio; export má bílou výplň a ostatní zobrazení světlé chybové stavy.
- [x] 6 nových jsdom testů, celkem 75 cílených testů, diff check a automatické sestavení; bez DB/RLS/SQL, nasazení a změny AGENTS.md.
- Neověřeno na fyzickém Android tabletu ani s konkrétním žákovským sešitem. Přihlášené živé preview v emulaci Androidu nemělo otevřený vlastní sešit, takže vizuální kontrola stage neproběhla; nevytvářela se žádná data.

## Slovní mrak – živé promítání jako Mentimeter
- [x] Výchozí živé zobrazení na projektoru i žákovském zařízení; explicitní Skrýt/Zobrazit přes sdílenou funkci a stávající settings.
- [x] Čitelný prázdný stav, kontrast podle karty, velká plocha a plynulá relativní velikost slov; skrýt editorský pokyn při promítání.
- [x] 21 cílených testů a prohlížeč s maketou: 1600×900 a 1280×720, 0/3/25 slov, světlý i tmavý podklad, učitelský přepínač; mrak 63,6 % výšky stage, bez ořezu a chyb stránky.
- Všechny síťové zápisy zachyceny mimo DB; skutečná realtime relace, fyzický projektor a zátěž 50 účastníky neověřeny. Bez DB/SQL/nasazení a AGENTS.md.
- [x] Slovní mrak: jediné kompaktní rozvržení otázky nahoře a velkého mraku uprostřed, 32–128 px podle četnosti; ostatní aktivity beze změny.
- [x] Ověřeno s maketou a blokovanými zápisy ve 1600×900 a 1280×720 s 0/5/25 slovy, světlým i tmavým podkladem; mrak 714 px (79,3 % stage), otázka 78 px, bez ořezu a chyb stránky.

## PRIORITA 1: Anketa – počítání hlasů
- [x] Sdílené `pollOptionId`: chybějící ID nahrazuje řetězec indexu, existující ID zachovává; použito ve výběru, odeslání, žákovských výsledcích i učitelském sčítání.
- [x] 5 testů ankety prošlo: jediný výběr bez ID, odeslání `["1"]`, sčítání číselných/řetězcových indexů 2/0/1 a vlastní ID; prošlo i 6 testů slovního mraku.
- [x] Prohlížeč s maketou: žák označil pouze první možnost a odeslal `["0"]`; učitel viděl 2 hlasy z 2 žáků, první možnost 2 (100 %) a tři možnosti 0. Všechny zápisy zachyceny mimo DB, bez chyb stránky.
- [x] Bodování pouze diagnostikováno: server u ankety klientem poslaných 100 bodů nemaže a přičítá je; frontendová změna na false/0 čeká na výslovné schválení.

## Žákovská zařízení – viditelnost zvolené odpovědi
- [x] Anketa: výrazný výběr 3 px v primary, tmavý podklad, světlý tučný text a zatržítko; po odeslání karta „Hlas odeslán“ ukazuje konkrétní zvolenou možnost.
- [x] MCQ: doplněno trvalé zatržítko vlastní volby a zachována čitelnost po odeslání; správnost ani odesílání beze změny.
- [x] Prošlo 30 regresních testů včetně přesně jednoho `aria-pressed`; prohlížeč ověřil před/po výběru a po odeslání v 390×844 a 1024×768. Kontrast 14,22:1, rámeček 3 px, text 700, bez chyb stránky; všechny zápisy zachyceny mimo DB.

## Žákovská zařízení – anketa a vstupní aktivity
- [x] Zachovány změny slovního mraku; opraven kontrast textu a duplicitní otázky bez změny odesílání, sessionStorage nebo zveřejňování.
- [x] Poll/wordcloud/wall bez velkého náhledu slidu; na šířku otázka vlevo a ovládání vpravo, ovládání v hlavičce, Hlasovat/Odeslat stále viditelné.
- [x] Ověřena anketa se 4 možnostmi před/po výběru v 390×844, 768×1024, 1024×768 a 1180×820; bez rolování, text 18 px a kontrast 15,35:1, řádky 56 px, bez odeslání a zápisů do DB.

## Zvednutá ruka bez překryvu
- [x] Upozornění „Hlásí se“ přesunout mimo tlačítko „+“ a ověřit na 390 px, tabletu a 1280+.

## AI hodnocení – Office přílohy
- [x] Sdílená extrakce XLSX/XLS a PPTX se zachováním vzorců a limity textu.
- [x] Strukturované důvody nepřečtení a upozornění v obou učitelských náhledech i portfoliu.
- [x] Stejné čtení učitelských materiálů; bez odeslání Office souboru jako obrázku.
- [x] Frontendové a Deno testy; bez nasazení, DB/RLS/SQL a změny AGENTS.md.

## Více oborů u třídy (5. 12. 2026)
- Hotovo: migrace 0115 (PK class_id+field_key, my_practice_access bez duplicit, placement podle průniku oborů), zaškrtávání oborů u třídy, štítky oborů, testy 58/58, transakční test s ROLLBACK.
- [x] Doplnění 5. 12. 19:59: 63 cílených testů, automatické sestavení OK; přihlášený browser 1280/390 s místně simulovanými zápisy: dva obory, read-back, potvrzené odebrání, druhý obor zachován, focus a bez přetečení/pageerror. Auth role odpovídající čtecímu DB ověření byla v testu zachována místní odpovědí, žádné skutečné zápisy.


## Pokračování A–E – 5. 12. 2026, 19:57 UTC
- [x] Dokončit browser 1280/390 více oborů třídy, bez skutečných zápisů.
- [ ] A: připraven první serverový validační guard (6 souborů/10 MiB, signatura vs MIME), 6 testů + 63 regresí prošlo, build OK. Bezpečné upload/náhled/EXIF vyžadují nasazení nové funkce, které zůstává zakázané; proto bucket/SQL/upload nezapnut. Návrh a hranice v .lovable/plan/denik-a-prilohy-2026-12-05.md.
- [ ] B: povolená část hotová: 0116 nová append-only hodnocení, známka 1–5 + text, autor za pracoviště, opravy s poznámkou/historií, žák vlastní čtení, třídní nic. Kontrola deníků/filtry a lokální upozornění >7 dnů. 73 testů, lint dotčených souborů, build OK; transakční test správce/žák/třídní/anon s ROLLBACK prošel, počty reviews/weeks/entries 0, F1 1/22/1 beze změny. Browser 1280/390 se simulovanými zápisy/read-back/oprava prošel. Vrácení týdne vyžaduje změny stávajících validátorů/RLS, zde zastaveno; zvonek není propojen se stávajícími notifications, lokální upozornění fronty a žáka + efektivní stav Hodnoceno. Fotografie blokuje A. Úplná nová role/školní matice a ostré UI zápisy neověřeny.
- [ ] C: docházkové přehledy a PDF za žáka/třídu/dostupné třídy školy hotové, 100 záznamů/dávka max 1000, náhled první dávky; bez fotografií/hodnocení. Správci: nehodnocené týdny a orientační zápisy mimo aktuální turnus, třídní pouze docházka. 76 testů, lint/build OK, browser 1280/390 s simulovanými daty + skutečný PDF download/1 strana ověřen. Doplněn export autorizovaných popisů/posledního hodnocení pro správce, třídní nikdy; 78 testů. Schodek plánovaných hodin nehotový (vyžaduje plánované hodiny ve stávajícím modelu). Omezení v .lovable/plan/denik-c-prehledy-2026-12-05.md.
- [x] D: návrh F2b ve .lovable/plan/denik-d-f2b-pristup-2026-12-05.md: bez účtu vs účet provozovny, hash/24h/rotace/atomické spotřebování/rate limit/žádné PII v URL, rizika veřejného endpointu, rozhodnutí Tyny. Pouze dokument, bez implementace/migrace/anon práv; build OK, regresní testy 76/76.
- [x] E: osnovy a stručné drafty všech 7 rolí v docs/practice-manuals/drafty-2026-12-05.md, zaměstnavatel A4 HTML + QR pouze veřejného webu Bezli. Není přístupový token, přihlášení ani publikace; nehotové funkce jasně označené. Kontrola jedné stránky a QR, regresní testy/build viz závěrečný report.
- Každý bod samostatný commit; testy a automatické sestavení, žádný deploy, AGENTS.md ani skutečné údaje se nemění.

- Závěrečný report A–E: .lovable/plan/denik-a-e-vysledek-2026-12-05.md; 78 testů, lint dotčených souborů a sestavení OK. Žádný deploy, AGENTS.md ani stávající data nebyly měněny.

## Nové zadání 0–5 (nahrazuje A–E)
- [x] 0: browser 1280/390 včetně zablokovaného odebrání; migrace 0117 nové triggery a ROLLBACK ověřeny, data 1/22/0 beze změny. Celá sada 2183 prošlo / stejných 13 původních selhání, opraven test vazby dlaždice. Souběh dvou relací neověřen. Build OK; report denik-0-soubezne-obory-2026-12-05.md.
- [ ] 1: připraveno: 0118 soukromá metadata/bucket, ROLLBACK 6/7/lock/žák/OV/třídní/anon, 6 Deno + 27 frontend testů a check/build OK. Upload/náhled funkce a UI za vypnutou aktivací; provozní ověření a aktivace blokované zákazem deploye. Metadata/soubory 0, skutečná data nedotčena. Report denik-1-soukrome-prilohy-2026-12-05.md.
- [ ] 2: připravené serverové kryptografické/pravidlové helpery + e-mailové rozhraní a 8 testů; build OK. Celé přihlášení/DB/portal neimplementované: nedostupný podrobný soubor z Bezli.cz, chybí dostupné připojení Resend/ověření domény, deploy zakázán. Žádné účty/e-maily. Report denik-2-pristup-pracoviste-2026-12-05.md.
- [ ] 3: školní hodnocení/fronta/historie a interní upozornění znovu ověřeny: 38 testů, ROLLBACK a browser 1280/390, build OK. Vrácení neimplementováno: vyžaduje změnu existujícího week validátoru, aktuální rozsah povoluje pouze nové objekty. Hlavní zvonek nepropojen. Report denik-3-hodnoceni-overeni-2026-12-05.md.
- [ ] 4: přehledy a PDF znovu ověřeny 23 testy + browser 1280/390 a skutečné stažení, build OK. Schodek plánovaných hodin nehotový (chybí plánované hodiny), ruční volna nepropojena, mobilní velká zátěž neověřena. Report denik-4-prehledy-overeni-2026-12-05.md.
- [x] 5: osnova a stručné drafty sedmi rolí v denik-5-manualy-2026-12-05.md, zaměstnavatel jednostránková osnova s bezpečným veřejným QR odkazem (ne přístupovým tokenem). Aktivace blokovaných funkcí a obsahové schválení zbývají.
- Bez skutečných zápisů či odeslání; každý bod samostatný commit.

- Souhrn aktuálního běhu: .lovable/plan/denik-0-5-vysledky-2026-12-05.md. Otevřené body čekají na nasazení příloh, dostupný návrh/připojení pro zaměstnavatele, povolení změny week validátoru a plánované hodiny. Zůstatek 65,41; odhad 63–120 kreditů.

- [x] Deník: rozepsané formuláře zaměstnavatelů/CSV nemizí při návratu do okna ani obnově přihlášení (koncept v sessionStorage).
- [x] Deník: obor každého žáka ve třídě – hromadné přiřazení (etapa A). Etapa B (omezení Vedoucího OV ve frontě/přehledech/PDF podle oboru žáka) čeká na schválení změn existujících funkcí.
