# Oprava oprávnění – výsledek 5. 12. 2026

## Změněno
- Aplikována `0127_practice_assignment_rights_no_homeroom`: pouze `practice_assign_student_fields`, `practice_workplace_student_access`, `practice_assign_students_to_workplace`.
- Třídní z titulu třídního nepřiřazuje nic. OV přiřazuje jen do vlastního oboru; existující efektivní cizí obor nepřeřadí. Vedení/admin školy spravují svou školu. Dosavadní podpora globálního systémového admina ponechána.
- `spf_read` i její helper beze změny: třídní čte obor své třídy. Přímé zápisy nejsou povolené.
- UI StudentPracticeFields a WorkplaceStudents skrývá přiřazovací ovládání bez vedení/OV; nenabízí OV cizí cílové obory. PracticePeopleManager předává školu. Manuály sjednocené. Žádné změny původních pravidel practice_placements ani bodu D.

## Ověření
| Oblast | Výsledek |
|---|---|
| Skutečná DB, třídní obě RPC | Odmítnuto; čtení třídy 3 obory/řádky zachováno; přímý INSERT odmítnut |
| Skutečná DB, OV | Vlastní obor i pracoviště OK; cizí obor/pracoviště/žák odmítnut; přeřazení cizího oboru odmítnuto |
| Skutečná DB, vedení/admin školy | Obě přiřazení OK |
| Skutečná DB, demo/anon | Obě přiřazení a čtení oborů blokované |
| Návrat dat | ROLLBACK; QA třída/firma/pracoviště 0; class_practice_fields 6, school_staff_roles 24 stejně jako před testem |
| Práva/katalog | Tři funkce SECURITY DEFINER/search_path public, anon EXECUTE false; authenticated EXECUTE true s vnitřní kontrolou. student_practice_fields RLS true, anon SELECT false, authenticated INSERT/UPDATE/DELETE false |
| Unit/regrese | 153/153, 13 souborů; nová pravidla 4 testy |
| Browser 1280/390 | Skrytá tlačítka v čtecím pohledu, OV pouze vlastní nabídka, simulované přiřazení oboru a pracoviště, viditelný read-back; bez pageerror a vodorovného přetečení |
| Lint/sestavení | Dotčené čtyři soubory bez chyb; automatické sestavení OK |
| Poradce DB | 384 nálezů stejně jako před opravou. Tři dotčené funkce: pouze očekávané WARN authenticated SECURITY DEFINER; žádné nové anon oprávnění |

## Neověřeno a rizika
- Neproběhla celá sada projektu ani plná transakční regrese všech týdnů/PDF. A/B/C/E zůstávají otevřené; hodnocení a jejich čtečky se v této opravě neměnily.
- Browser používá skutečnou přihlášenou relaci, ale práva a zápisy simuluje; nejde o skutečný browser zápis pod účtem třídního/OV. Serverová matice běžela pod skutečnými přepnutými identitami v transakci.
- Samostatná transakční zkouška cizí školy a expirace modulu nebyla v tomto běhu opakována; původní školní/oborové kontroly zůstaly.
- Definice/rollback připraveny před migrací; skutečná transakční matice byla provedena až po aplikaci 0127, nikoli před ní. Nejde o tvrzení, že byl dodržen původní požadovaný test před aplikací.
- Globální admin podpora a souběžné role se zachovávají: osoba současně třídní a OV může přiřazovat z práva OV, nikoli z třídního.
- Aktivace serveru portálu stále čeká na PRACTICE_PORTAL_PEPPER; žádný deploy/publish, e-mail, auth účet ani změna AGENTS.md.

## Soubory
- `drizzle/migrations/0127_practice_assignment_rights_no_homeroom.sql` a nástrojem spravovaná metadata.
- `src/lib/practice-permissions.ts`, `.test.ts`.
- `src/components/school/StudentPracticeFields.tsx`, `WorkplaceStudents.tsx`, `PracticePeopleManager.tsx`.
- `src/test/student-practice-fields-transaction.sql` (zastaralé očekávání přiřazování třídním nahrazeno podle opravy zadání), `practice-assignment-rights-browser.py`.
- `docs/practice-manuals/drafty-2026-12-05.md`, `roadmap.md`.
- Zde `plan.md`, `original.sql`, `changes.sql`, `rollback.sql`, `result.md`. Rollback není spuštěn.

## Kredity
Průběžně zaznamenáno 8,20 kreditů, zůstatek 56,15; nikoli konečná cena po ukončení odpovědi.
