# Kandidáti praxe podle členství ve třídě – výsledek 6. 12. 2026

## Změněno

- Dialog **Přidat žáky**, **Obory žáků** i nabídka **turnusů** nově používají členství v `class_members` a třídy dané školy. Podmínka `profiles.school_id` byla z nových funkcí odstraněna.
- Jako žák se nabídne pouze člen třídy s rolí `user`, bez rolí `teacher`, `school_admin`, `admin` a bez aktivní školní role. Demo uživatelé zůstávají vyřazeni.
- Výslovně určený testovací/preview žák `f5e87e00-4b0f-4ebc-9346-f2186d9101fe` je v těchto seznamech praxe povolen. Ostatní náhledy, statistiky a licence se neměnily.
- Pokud má žák odpovídající obor ve více třídách, klient i RPC stabilně použijí třídu s nejmenším textovým UUID. Žák se v dialogu ukáže jednou a více členství ho nezablokuje.
- `practice_assign_student_fields` ani `practice_assign_students_to_workplace` nevyžadují školu v profilu. Přiřazovací práva Vedoucího OV, vedení a admina školy jsou beze změny; třídní nic nepřiřazuje.
- Původní `practice_rotation_roster` nebyl změněn ani odstraněn. Pro turnusy se používá nová `practice_class_student_roster`.

### Databázové migrace

- `0128_practice_class_member_candidates`: pouze tři nové funkce z předchozí aktivace a jedna nová čtecí funkce.
- `0129_fix_new_class_member_candidate_demo_guard`: oprava jednoho překlepu v právě přidané funkci z 0128.
- `0130_allow_requested_preview_student_in_practice_rosters`: výslovně požadovaná výjimka pro preview/testovacího žáka pouze v těchto nových funkcích praxe.

Žádná migrace nemění tabulky, RLS politiky, GRANTy tabulek ani existující řádky.

## Ověřeno

### Skutečná databáze, vše v BEGIN/ROLLBACK

- Testovací žák s `profiles.school_id = NULL` je v seznamu třídy Č2.A i mezi kandidáty pro Školní jídelnu s oborem `kuchar_cisnik`.
- Kristýna Herinková jako učitelka/administrátorka se v seznamech žáků nenabídne a přímé přiřazení jejího účtu jako žáka bylo odmítnuto.
- `practice_assign_student_fields` přijal žáka bez školy v profilu; kontrolní volání se stejným oborem vrátilo 0 a nic nezměnilo.
- Dočasné přiřazení žáka ke Školní jídelně prošlo, čtení potvrdilo jedno přiřazení a stabilní výběr třídy Č2.A.
- Pokus o přesun byl bezpečně odmítnut stávajícím pravidlem. Původní dočasné přiřazení zůstalo nezměněné; úspěšný přesun patří do schváleného bodu C.
- Po ROLLBACK: přiřazení žáka 0, dočasná období tříd 0, turnusy 2, obory žáka 2 a historie oborů 2 – shodně se stavem před testem. Tyniny řádky nebyly změněny.

### Prohlížeč a testy

- Skutečný dialog Školní jídelny: 1280 px i 390 px, žák viditelný, učitelka chybí, žádné horizontální přetečení, žádné kliknutí na uložení.
- Skutečné Obory žáků Č2.A: žák viditelný a učitelka vyřazená; ostrý snímek desktopu. Mobilní obory a oprávnění prošly regresní maketou na 390 px.
- Turnusy: nový seznam a zobrazení žáka ověřeny regresní maketou na 1280 px i 390 px.
- Hlavní regrese oprávnění: třídní jen čte, Vedoucí OV pouze vlastní obor, maketovaná přiřazení prošla na obou šířkách; chyby stránky 0.
- Cílené unit testy: 20/20. Automatické sestavení po poslední změně kódu: build OK. `git diff --check` bez chyb.

## Neověřeno / zbývající rizika

- Úspěšný přesun mezi pracovišti není v tomto kroku funkční; stávající validátor se podle zákazu neměnil. Bod C zůstává otevřený.
- Stabilní výběr jedné třídy u více členství je deterministický, ne pedagogická volba konkrétní třídy. Pokud má být volba na učiteli, vyžaduje samostatné rozšíření dialogu a RPC.
- Nebyla publikována ostrá adresa; kontroly proběhly proti skutečné databázi a v místním přihlášeném náhledu.

## Soubory

- `src/components/school/WorkplaceStudents.tsx` využívá opravené RPC; společné filtrování je v `src/lib/workplace-students.ts`.
- `src/components/school/StudentPracticeFields.tsx`, `src/components/school/PracticeRotationsManager.tsx` a `src/lib/practice-student-names.ts` používají nový seznam.
- Testy a makety: `src/lib/practice-student-names.test.ts`, `src/lib/workplace-students.test.ts` a čtyři existující průchody v `src/test/practice-*-browser.py`.
- SQL a tento výsledek: `.lovable/plan/class-member-candidates/`.

## Kredity a publikace

Průběžná spotřeba tohoto požadavku: **9,60 kreditu**; zůstatek pracovní oblasti: **32,10 kreditu**. Čísla nejsou finální účtenkou.

Nebyl spuštěn deploy ani publikace a `AGENTS.md` nebyl změněn.
