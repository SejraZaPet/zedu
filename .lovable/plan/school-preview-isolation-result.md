# Náhled admina školy – izolace, 5. 12. 2026

## Příčina
Banner mění pouze efektivní roli rozhraní. Globální přihlášení i databázová role admin zůstávají. ClassesManager načítal všechny povolené třídy bez školního filtru. RPC my_practice_access a my_practice_employer_schools rovněž mohly vracet adminovi další školy.

## Změněno
- SchoolPreviewBoundary nejdříve načte školu z profilu přihlášeného účtu, školní třídy/profily/týdny/dny a až potom zpřístupní náhled.
- school-preview-scope přidává školní filtr do čtecích dotazů a kontroluje i odpověď. Bez školy jsou seznamy prázdné. Třídy s NULL školou i jinou školou jsou vyloučené.
- Nepřímé seznamy (členství, role, hodnocení, denní zápisy, přílohy) používají školní allowlist. RPC přehledů deníku se omezují na tuto školu; cizí školní/třídní parametr se neodesílá.
- SchoolAdmin nepoužívá globální bypass viditelnosti modulu ani seznam všech škol v tomto režimu.
- Cache výběru tříd je oddělena podle náhledu; vstup/výstup náhledu remountuje obrazovky.
- Automaticky generovaný klient, AGENTS.md a databáze zůstaly beze změny. Nic nasazeno nebylo.

## Ověřeno
- 47 testů / 5 souborů prošlo, včetně 15 nových konkrétních testů školního filtru. JSDOM spuštěn s dočasným prázdným adaptérem volitelného canvas, protože canvas.node v prostředí chybí.
- Lint tří nových implementačních/testovacích souborů bez chyb.
- Automatické sestavení: build OK.
- Skutečná přihlášená relace Tyny, localhost, 1280 a 390 px: náhled Žatec má 14 aktivních tříd, Charbulova nezobrazena. Přímý detail brněnské třídy zobrazí „Třída nebyla nalezena“.
- Panel školy a Digitální deník zobrazují Žatec, bez Charbulovy, bez pageerror. Snímky ověřeny vizuálně.
- Browser pouze četl; existující background PATCH/consent zápisy byly zachyceny a neodeslány. Žádná testovací data ani e-maily.

## Neověřeno / rizika
- Skutečný test RLS pod školní identitou zůstává neověřený: read_query nemá právo SET ROLE authenticated. Tato změna nedokazuje ani nemění skutečnou databázovou izolaci.
- Globální JWT nadále existuje; ochrana je výhradně klientský náhled, nikoli bezpečnostní hranice. Nejde o přihlášení jako Stanislava.
- Škola náhledu je profiles.school_id; libovolný přepínač jiné školy není přidán.
- Allowlist nepřímých řádků se načítá při vstupu do náhledu. Nově vzniklé týdny/dny/žáci se mohou projevit až po obnovení stránky (bezpečně skryté, nikoli cizí data).
- Fronta hodnocení a PDF ověřeny unit regresí; nejsou k dispozici skutečné deníkové týdny pro jejich neprázdný browser průchod. Všechny školní záložky nebyly jednotlivě proklikány.
- Úplná sada projektu nebyla spuštěna. Kontaktní funkce nebyly upravovány.

## Soubory
src/lib/school-preview-scope.ts, src/lib/school-preview-scope.test.ts, src/components/SchoolPreviewBoundary.tsx, src/contexts/AuthContext.tsx, src/pages/SchoolAdmin.tsx, src/hooks/useTeacherClasses.ts, src/test/view-as-admin-school-admin.test.tsx, roadmap.md a tento report.