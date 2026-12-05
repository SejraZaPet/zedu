# Výsledky auditu Digitálního deníku – 5. 12. 2026

**Audit není kompletně dokončen.** Nic nebylo nasazeno; AGENTS.md, auth účty ani e-maily nebyly změněny. Žádná existující data nebyla upravena nebo smazána. SQL změny pouze v nových funkcích deníku a přesně schválená omezení dvou triggerů.

| Test | Výsledek |
|---|---|
| Celá unit sada před opravami | 2 136 prošlo / 13 selhalo, 363 souborů |
| Celá unit sada po opravách | 2 144 prošlo / stejných 13 selhalo, 363 souborů |
| Cílené testy deníku po opravách | 63/63 prošlo |
| Celý lint | Před: 4 578 chyb / 212 varování; po: 4 577 / 209. Projekt jako celek neprochází |
| Lint dotčené logiky/stránek deníku | 0 chyb, 1 varování usePracticeAccess cleanup |
| Automatické sestavení platformy | Poslední signál 07:24:51 UTC: build OK |
| Samostatný typecheck a produkční build | Neověřeno odděleným příkazem; platforma zakazuje ruční spuštění těchto kontrol |
| Dva triggery EXECUTE | 0112 aplikována, anon/authenticated nemají EXECUTE; triggery v transakčních INSERTech fungují |
| F2 transakční test | Prošlo: vedoucí vlastní obor, vedení vlastní škola, třídní a demo žádní zaměstnavatelé; příprava/rotace/hash pozvánky; vše ROLLBACK |
| Matice 15 tabulek × 13 identit SELECT/DELETE | Částečná: postupně admin, admin školy, vedení, vedoucí A/B, třídní, učitel, aktivní a neaktivní žák. Běh skončil u žáka jiné školy na chybném očekávání testu (očekáváno 1, skutečně 0). Nejde o potvrzený únik. Úplné opakování nedokončeno |
| Kompletní INSERT/UPDATE matice všech tabulek a RPC | Neověřeno; pouze vybrané větve F2 a F4 |
| Zápis mimo turnus | Reprodukována chyba, oprava 0113, opakovaný authenticated test odmítl sobotu při pondělní předvolbě |
| F4 skutečná žákovská identity v transakci | Prošlo: include výjimka, >8 h není blokace, 9 h dopočet, překryv odmítnut/navazující čas přijat, cizí týden nečitelný/nezapisovatelný, úprava draftu, odeslání, zamčené INSERT/UPDATE odmítnuty. ROLLBACK |
| Časovač/Prague/DST | Unit testy prošly včetně hranic, zimního/letního času, neexistujícího jarního času a opakované podzimní hodiny. Úplné DB přechody nedokončeny |
| Historie po expiraci | Opraveny čtecí funkce 0113; konečná transakční simulace expirace neověřena |
| Turnusy a svátky | Unit testy prošly, včetně ISO 53→1 a 1. 1. 2027; SQL svátkový helper zaveden, kompletní porovnání s českým generátorem pro 2026–2028 neověřeno |
| Školní panel browser | 30 skutečně dosažených školních obrazovek (15× desktop 1280/mobil 390), checklist, query odkazy/zpět; další 2 průchody byly ovlivněny lokálním přepnutím role, nejsou započítány. Bez přetečení/pageerror/HTTP 4xx/5xx v posledním čtecím průchodu |
| Učitel browser regrese | Přehled, úkoly, kalendář, deník otevřeny; jejich zapisovací funkce nebyly spuštěny |
| Žák browser F4 | Místně simulované zápisy a role ve skutečné relaci: nový týden, den, varování, úprava, odeslání/zamčení, 390 px bez přetečení/pageerror. Není to skutečný end-to-end zápis žáka |
| Přístupnost | Vizuálně zkontrolovány snímky; úplný focus/kontrast/čtečka audit a vynucené loading/error stavy neověřeny |
| CSV bezpečnost | Náhled odmítá =,+,-,@; čtyři konkrétní regresní testy prošly. Server importu nezískal nový filtr; nesmí se tvrdit úplná serverová ochrana CSV |
| XSS | Description renderováno jako text React; transakčně uložen text <script> do nového řádku. Úplný browser XSS audit všech poznámek nedokončen |
| Advisor | 367 → 363 nálezů po odebrání dvou triggerových oprávnění (anon + authenticated). Ostatní deníkové definer nálezy vyžadují posouzení, ne automatické odvolání |
| Security scan | Dokončen: 7 nálezů (4 warn, 3 info), žádný uvedený objekt nového deníku; není to důkaz úplné bezpečnosti |

## Opravené chyby
1. Server přijímal den mimo F3 turnus. Nový neveřejný helper a triggerová kontrola respektují předvolby, parity, include/exclude a české svátky.
2. Čtecí funkce historie závisely na aktivním modulu. Odebrána pouze tato podmínka z nových funkcí deníku; oprávnění vlastního člena a vedoucího/vedení zůstala, třídní jen docházkové RPC. Zápis stále vyžaduje aktivní modul.
3. Klient ignoroval sekundy serverových časů: doplněno ověření a výpočet sekund, test půlminutového překryvu.
4. CSV náhled přijímal vzorce: doplněno odmítnutí čtyř prefixů.
5. Nepřihlášený usePracticeAccess mohl zůstat načítat: prázdný stav se ukončí. Odstraněny části lint nálezů v deníku; nejde o dokončený audit všech původních nálezů panelu.

## Předexistující nálezy mimo deník – NEOPRAVENY
- Původních 13 unit selhání: BezlaiTutorChat (3), academy-view (7), ai-models-single-source (1), presentation-editor-layout (1), MoodCard (1). Stejná jména selhání před i po změnách.
- `student_practice_sessions` a `student_practice_recommendations` mají anon SELECT i INSERT granty; samotný GRANT nedokazuje přístup přes RLS. Žádná práva nebyla změněna.
- Advisor hlásí definer views `schools_public`, `game_players_public`, mnoho veřejně spustitelných definer funkcí a performance nálezy; neopraveno mimo rozsah.
- Security scan hlásí marketplace_settings, learning_methods, avatar_item_base_variants, study_methods a veřejný listing tří již veřejných úložišť. Bez úprav.

## Data a souběh
Výchozí čtecí stav auditu: school_modules 0, obory 0, přiřazení 1, ostatní deníkové tabulky 0. Během auditu vznikl skutečný modul školy s updated_at **07:14:09 UTC**, mimo testovací transakce; všechny prohlížečové zápisy byly blokované. Modul byl ponechán. Finální kontrola: **school_modules 1, school_staff_roles 1, ostatních 13 tabulek 0**. Nelze vrátit původní nulu bez zakázaného smazání skutečných dat. Tynino přiřazení ID 63faf2ab-0e5d-4567-affa-7887195a0e01 beze změny.

## Rizika / nedokončené
Kompletní DB matice INSERT/UPDATE/DELETE/RPC všech 13 identit, expirace DB, všechny vypnuté módy/období, svátky DB 2026–2028, úplná přístupnost/loading/error browser a skutečné zapisovací end-to-end průchody zbývají. Školní ruční volna nemají schválený zdroj; přílohy a zaměstnavatelské účty nevytvářeny. Testy vyžadují dočasné fixture řádky pouze s ROLLBACK. Vytvořený test practice-audit-validation.sql s dnešním vyloučeným weekday byl samostatně znovu spuštěn a prošel s ROLLBACK; původní sobotní reprodukce a úplný F4 regresní běh výše také proběhly.

## Soubory
Migrace 0112/0113 a jejich metadata, generované typy; practice-diary.ts/test, practice-employers.ts/test, practice-permissions.test, practice-rotations.test, usePracticeAccess, StudentPracticeDiary, TeacherPracticeDiary; transakční testy F2/F4 + practice-audit-validation.sql; roadmap a dva auditní dokumenty. Přesný rollback je v digitalni-denik-audit-2026-12-05.md, pouze návrh.
