# Korekce technického účtu náhledu – 6. 12. 2026

## Rozsah a změny

- Technický účet `f5e87e00-4b0f-4ebc-9346-f2186d9101fe` (`preview-…@preview.invalid`, záznam v `preview_students`) nebyl použit jako testovací žák a nebyl nikam přidán.
- Předchozí migrace `0130_allow_requested_preview_student_in_practice_rosters.sql` ve čtyřech nových funkcích nahradila vyloučení technických účtů podmínkou `AND TRUE`. Aktuální definice mají právě jeden takový výskyt.
- Protože tato korekce zakazuje změny DB/RLS, vznikl pouze **neaktivovaný** návrh `restore-preview-student-exclusion.sql`. Ten po samostatném schválení obnoví `AND NOT public.is_preview_student(p.id)` ve funkcích:
  - `practice_workplace_student_data(uuid)`
  - `practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean)`
  - `practice_assign_student_fields(uuid,uuid[],text)`
  - `practice_class_student_roster(uuid)`
- Návrh nemění tabulky, RLS, GRANT ani data. Nebyl spuštěn; skutečné vyloučení technického účtu v ostrých funkcích proto stále čeká na aktivaci.
- Produkční frontend, řazení, formát „Příjmení Jméno“, výběr školy ani zpětné potvrzení uložení nebyly v této korekci měněny.

## Ověření na skutečné DB s rollbackem

Test: `src/test/practice-normal-students-transaction.sql`.

Použiti výhradně běžní žáci:

- Kryštof Žák `541c55fc-c539-44f9-8ecf-576f6e583195`, škola Žatec.
- Jakub Žák1 `7f976eb2-9dfd-4a85-a84d-a50b86ab31ef`, bez školy.
- Klára Žák2 `e77ceb5c-b92e-4995-aad0-5037ce83d5b9`, bez školy.
- Matěj Žák3 `0373ee19-6f28-4709-985d-2e3f85507fdc`, bez školy.

V jedné transakci pod identitou globálního admina prošlo:

1. Žádný z nich není preview/demo účet a žádný původně nebyl členem Č1.A.
2. Dotaz odpovídající ClassMembersDialog bez přepínače nabídl Kryštofa a skryl tři žáky bez školy; se zapnutým „Zobrazit i žáky mimo školu“ byli dostupní všichni čtyři.
3. Dočasné přidání všech čtyř do archivované Č1.A `62308e58-60eb-4db7-bdda-e3b398933f18`.
4. Dočasné přiřazení oboru `kuchar_cisnik`; Č1.A má dva obory, takže samotné členství bez oboru nestačí pro nabídku Školní jídelny.
5. Všichni čtyři byli v `practice_class_student_roster` a mezi kandidáty `practice_workplace_student_data` pro Školní jídelnu `9ac4a301-443f-4f5e-a386-7b60b82bd4c6`.
6. Technický účet se v Č1.A mezi kandidáty neobjevil; nebyl do transakce přidán.
7. `ROLLBACK` proběhl. Následné nezávislé čtení potvrdilo `temporary_members=0`, `temporary_fields=0`, `temporary_history=0`.

První pokus testu skončil na dvojznačném názvu proměnné `school`; transakce byla přerušena a vrácena. Po přejmenování na `v_school` celý test prošel.

## Frontend, testy a build

- Reálný prohlížeč, globální admin, archivovaná Č1.A: všichni čtyři běžní žáci nalezeni hledáním bez diakritiky ve formátu „Příjmení Jméno“.
- Bez přepínače byl Jakub Žák1 skrytý, po zapnutí „Zobrazit i žáky mimo školu“ dostupný.
- Ověřeno 1280×1800 a 390×844 px; dialog bez horizontálního přetečení, žádné chyby stránky.
- Nebylo kliknuto na přidání žáka. Jediný automatický PATCH vlastního profilu administrátorky byl síťově zablokován; skutečné zápisy 0.
- Cílené testy: **22/22** (české řazení, stránkování kandidátů, výběr školy, read-back a chybové toasty).
- Poslední záznam sestavení: **build OK**.
- Nasazení, publikace, změny `AGENTS.md`, DB/RLS/GRANT a trvalé změny dat: **0**.

## Neověřeno / blokováno

- Neaktivovaný SQL návrh nebyl spuštěn ani ověřen změnou definic v rollbacku, protože i taková dočasná změna by odporovala aktuálnímu zákazu DB změn. Jeho použití vyžaduje samostatné schválení a následný funkční test odmítnutí technického účtu.

Poslední měření kreditů: zůstatek **8,23**; tato korekce přibližně **4,40** kreditu.
