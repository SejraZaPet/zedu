# Ukončení, přesun a změna období pracoviště — 6. 12. 2026

## Příčina
- `WorkplaceStudents` volalo `public.practice_end_workplace_student(uuid)`, která v ostré databázi neexistovala. „Přesunout jinam“ otevíralo pouze upozornění a „Změnit období“ v UI nebylo.
- Původní `practice_rotation_validate` povoloval u aktivního řádku pouze změnu `ended_at`; zkrácení `valid_to` pro přesun blokoval.

## Původní stav, nové definice a rollback
- Původní validátor: `original-validator.sql` (před změnou ověřen přes `pg_get_functiondef`).
- Nová definice: `new-migration.sql`.
- Rollback: `rollback.sql`; obnoví původní validátor a čtecí funkci bez capabilities a odstraní pouze dvě nové RPC. Nebyl spuštěn.
- Aplikováno `0133_practice_workplace_end_move_period.sql` a opravné `0134_fix_practice_rotation_preset_validator_typo.sql`. Opravná migrace odstranila překlep ve větvi turnusových předvoleb ještě před regresními testy; ostrá data se v migracích neměnila.
- `NOTIFY pgrst, 'reload schema'` je součástí migrace. Live katalog potvrdil obě funkce a ACL pouze `authenticated`/`service_role`; `public` a `anon` EXECUTE nemají.

## Nová pravidla
- `practice_end_workplace_student`: aktivní přiřazení ukončí a zkrátí konec bez mazání či změny žáka, třídy a pracoviště. Oprávnění se odvozuje od oboru pracoviště, takže lze ukončit i starý nekonzistentní řádek.
- `practice_move_students`: atomicky ukončí všechna překrývající se aktivní přiřazení, zkrátí je ke dni před novým začátkem a vloží nový řádek s ověřenou členskou třídou a shodným oborem. Stejná funkce při stejném cílovém pracovišti mění období bez ručního ukončování.
- Validátor u `practice_placements` povoluje pouze zkrácení `valid_to` a/nebo ukončení aktivního řádku. Změna identity, prodloužení a úprava již ukončené historie jsou odmítnuty. Turnusové předvolby a výjimky používají původní pravidla.
- UI zobrazí „Přesunout jinam“, „Změnit období“ a „Ukončit“ jen po potvrzení capabilities z databáze. Technické chyby nahrazuje text „Akci se nepodařilo provést, zkuste to znovu.“ Hromadný přesun z dialogu přidání má jediné potvrzení; kombinaci nových a přesouvaných žáků UI bezpečně oddělí.

## Skutečná DB — vždy vrácené transakce
Testy byly spuštěny přes transakci migračního nástroje se závěrečnou úmyslnou chybou, takže se nezapsala migrace ani testovací data.
- `ROLLBACK_TEST_OK: move 50, move 1, period and end passed` — 50 původních řádků zkráceno na 2027-01-31, 50 nových s ověřenou třídou; samostatný přesun 1, změna období a ukončení.
- `ROLLBACK_TEST_OK: overlap, homeroom, foreign field and demo rejected` — překryv, třídní bez oprávnění, cizí obor a demo odmítnuty; identita třídního byla v testu ověřena.
- `ROLLBACK_TEST_OK: identity, prolongation and anonymous execution rejected` — změna žáka, prodloužení a anonymní EXECUTE odmítnuty.
- Po testech: dočasné třídy 0, firmy 0, pracoviště 0, placementy 0.

## Hlášený placement — nezměněn
- Řádek `794a47e3-c4e2-4791-b666-43552ff7608c` byl již před touto migrací ukončen (`ended_at=2026-12-06 07:21:08.762778+00`). Migrace ani testy jej nezměnily.
- `class_id` zůstává Č2.A (`40abff8f-8572-429b-96a4-cc9c1d94f9d6`), `valid_from=2026-12-06`, `valid_to=2027-08-31`.
- Textový návrh UPDATE na Č3.A je v `placement-update-proposal.sql`; NEBYL spuštěn.

## Frontend a QA
- 16/16 cílených testů `src/lib/workplace-students.test.ts`.
- `oj typecheck -b --noEmit` prošlo; ESLint tří dotčených frontendových souborů prošel; `git diff --check` prošel.
- Automatické sestavení po poslední opravě: `build OK`.
- Přihlášený Playwright 1280/390: skrytí tlačítek při chybějících capabilities, změna období, přesun s potvrzením, technická 404 nahrazená bezpečným textem a úspěšné ukončení. 0 pageerror, 0 vodorovné přetečení. Všechny browser zápisy byly pouze simulované makety REST.

## Neověřeno
- Skutečné ovládání na publikovaném bezli.cz po publikaci a ostrý zápis na konkrétním Tynině řádku; publikace ani deploy nebyly spuštěny.
- `AGENTS.md` nebylo změněno. RLS existujících tabulek nebylo změněno.
