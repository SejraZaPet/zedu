# Pokračování deníku – 6. 12. 2026

## Změněno
- `d42f63e9`: server a Deno testy přesunuty z neaktivní složky do `supabase/functions/practice-workplace-portal`; lokální testovací server má opravený import.
- `supabase/config.toml`: pouze nový blok veřejného portálu `verify_jwt=false`. Školní operace nadále ověřují JWT a oprávnění k pracovišti v kódu; veřejné operace podepsanou relaci a service-only příkaz.
- Žádná nová migrace v tomto běhu. Role již opraveny v 0127/3e2cceb4; UI a manuály již odpovídají pravidlu, nebyly zbytečně přepisovány. Bod D není prováděn.
- AGENTS.md, původní data, e-maily a auth účty beze změny. Žádný ruční deploy/publish nástroj nebyl volán.

## Ověřeno proti skutečné DB
- Matice obou přiřazovacích funkcí v BEGIN/ROLLBACK se skutečným přepnutím identity: třídní odmítnut a obory své třídy čte; OV vlastní obor/pracoviště OK, cizí odmítnut, cizího žáka nepřeřadí; vedení/admin školy OK; demo/anon odmítnut.
- Pouze nové fixture řádky; po ROLLBACK QA třída=0, firma=0, pracoviště=0. Celkové class_practice_fields=6, school_staff_roles=24, stejné jako předchozí ověřený stav.
- Klíč portálu existuje (ověřeny jen názvy Secrets, nikdy hodnota).

## Další ověření
- 45/45 cílených unit testů; 10/10 Deno testů včetně všech devíti operací bez klíče bez autorizace a DB volání; Deno check vstupu OK.
- První unit běh narazil na chybějící canvas.node v prostředí; opakování čistých logických testů s prostředím node prošlo, testovací pravidla se neměnila.
- Automatické sestavení: poslední záznam build OK 04:56:06 UTC.
- Browser 1280/390: skutečné požadavky, bezpečné hlášení nedostupnosti, žádný pageerror ani vodorovné přetečení. Nejde o úspěšný PIN průchod.

## Neověřeno / blokátor
- Skutečný endpoint practice-workplace-portal opakovaně vrací HTTP 404 NOT_FOUND i po commitu. Browser požadavky navíc selhávají síťově (ERR_FAILED); zobrazuje se správné nedostupné hlášení.
- Automatické zpřístupnění funkce není potvrzené; ruční deploy zakázán, proto nebyl použit. Nejde o důkaz chybného pepperu a Tyna jej nemusí zadávat znovu.
- PIN → vlastní žák → potvrzení hodin proti skutečnému serveru NEPROŠLO/NEOVĚŘENO. Pro HTTP test nebyla zakládána žádná trvalá testovací data, protože server není dostupný.
- A/B/C/E nebyly zahájeny: požadované pořadí vyžaduje dokončení kroku 1. Není to zastavení pro nedostatek kreditů.
- Celá sada projektu, nové RLS regresní scénáře A/B/C/E, nové PDF a 150 přiřazení nebyly v tomto běhu opakovány.
- Externí dokument denik-praxe-zavazna-pravidla nebyl mezi soubory tohoto projektu nalezen; dodrženy zde dostupné schválené plány, paměť a aktuální zadání.

## Kredity
Průběžné měření: tento požadavek 3,60 kreditů, zůstatek 54,48; konečná cena po uzavření může být vyšší.

## Co zbývá před publikací
1. Ověřit dostupnost automaticky aktivovaného serveru, poté skutečný PIN/žák/potvrzení, izolaci A/B, zrušení relace a úklid vlastních fixture dat.
2. Dokončit A, B, C, E; před každou změnou původní/nová definice, rollback, test před aplikací, pak migrace a samostatný commit.
3. Regrese rolí/deníku/demo/anon a browser/PDF; teprve poté publikace Claudem.

## Commity a hranice publikace
Nový aplikační commit tohoto běhu: d42f63e9. Závěrečný dokumentační commit bude v git log.
Přesný rozdíl vůči poslední publikované verzi nelze z lokálního git log spolehlivě určit; není ověřen identifikátor publikovaného commitu. Publikace vydává celý aktuální frontend, nikoli jen tento commit. DB změny a automatické funkce mají samostatný životní cyklus.
Dohledatelná posloupnost od předchozího souhrnu 6c738205 (nejde o potvrzený seznam nepublikovaných commitů):
1cc05943, ca44b729, 56e96d9a, a30d48ae, ba5caf06, 32b79c05, 14e95dde, 2368dbe8, d800f2b1, e5172243, 7eb845be, 85c200fa, 3e2cceb4, d42f63e9 a závěrečný dokumentační commit.
