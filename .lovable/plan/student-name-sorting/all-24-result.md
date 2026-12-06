# Všech 24 seznamů žáků, členové třídy a škola — 6. 12. 2026

## Rozsah
- Bez publikace, deploye, SQL, změn DB/RLS/dat a bez zásahu do `AGENTS.md`.
- Priorita před A/B/C/E; tyto etapy nebyly zahájeny.
- Všechny zápisy v prohlížeči byly zachyceny a simulovány. Následné čtení potvrdilo `profiles.school_id NULL` a žáka stále mimo třídu L1.

## Změněno
- `src/lib/student-name.ts` je jediný zdroj českého řazení a formátu „Příjmení Jméno“; nově přímo podporuje i administrativní `studentId` a camelCase jména.
- Všech 24 inventarizovaných míst používá sdílené funkce. Žebříčky zůstávají podle výsledku, náhodné skupiny náhodné, fronta hodnocení chronologická, aktivity podle `activity_index`, zápisy do učebnice podle data a detailní pokusy v původním pořadí. CSV schémata a oddělené sloupce se nezměnily.
- `ClassMembersDialog`: členové i kandidáti se řadí na klientovi česky, zobrazují „Příjmení Jméno“, hledání je bez diakritiky/velikosti písmen a kandidáti se načítají po stránkách po 1000 až do konce.
- Přepínač „Zobrazit i žáky mimo školu“ nabízí skutečného testovacího žáka i při `school_id NULL`.
- Uložení školy čte zpět `id, school_id`; úspěch se hlásí jen při přesné shodě. Chyba databáze, prázdná odpověď oprávnění i odchylka uložené hodnoty zobrazí destruktivní toast s důvodem.
- Tabulka a filtr uživatelů používají skutečnou vazbu školy před registračním volným textem, aby uložená změna nebyla vizuálně skrytá.

### Změněné aplikační soubory
- `src/components/admin/ClassMembersDialog.tsx`
- `src/pages/TeacherClassDetail.tsx`
- `src/pages/TeacherSubjectClass.tsx`
- `src/pages/TeacherSubjectGroups.tsx`
- `src/components/assignments/AssignmentRecipientsPicker.tsx`
- `src/components/teacher/TeacherEvaluationPanel.tsx`
- `src/components/notifications/NotificationComposer.tsx`
- `src/components/admin/AssignmentDetailDialog.tsx`
- `src/components/admin/AssignmentResultsDashboard.tsx`
- `src/components/classroom/PeopleTools.tsx`
- `src/components/teacher/QuickRecognitionCard.tsx`
- `src/pages/TeacherAssignments.tsx`
- `src/lib/grading-review.ts`
- `src/components/admin/ClassResultsManager.tsx`
- `src/pages/TeacherTextbooks.tsx`
- `src/pages/TeacherResults.tsx`
- `src/components/teacher/ClassBulkActions.tsx`
- `src/components/admin/UserSchoolAssignment.tsx`
- `src/components/admin/UsersManager.tsx`
- sdílené/testovací: `student-name.ts`, `class-member-students.ts`, `user-school.ts` a jejich testy; rozšířen mock `class-open-and-portfolio-links.test.tsx`.

## Proč byla škola stále NULL
- Předchozí ověření záměrně zachytívalo PATCH a vracelo maketovaný úspěch; skutečný zápis tedy po něm nemohl v databázi přibýt. To je prokázaná příčina stavu po minulém hlášení.
- Samotný dřívější Tynin pokus v dostupné telemetrii zaznamenán není, proto zpětně nelze tvrdit, zda její konkrétní klik skončil chybou účtu, RLS nebo jiným selháním. Existující pravidla však globálnímu adminovi UPDATE profilu povolují a INSERT do `class_members` také; žádné pravidlo se neobcházelo.
- Původní UI potvrdilo úspěch už po vrácení samotného ID, bez ověření vrácené hodnoty školy. Toto slabé místo je nyní opraveno a pokryto testy.

## Ověřeno
- **50/50 testů v 10 souborech**: české C/Č/Ch/Š, shodná příjmení, mixed case, prázdná příjmení, `studentId`, hledání bez diakritiky, 1001 kandidát ve dvou stránkách, read-back školy, prázdná odpověď, odchylka i konkrétní chyba databáze; regrese chronologie a náhodných nástrojů.
- `oj typecheck -b --noEmit`, `git diff --check`, lint nových sdílených funkcí a automatické sestavení.
- Skutečná data v prohlížeči: 592 profilů, třída L1, přepínač mimo školu, hledání `zak testovaci` našlo „žák Testovací“. Zachycený POST obsahuje správné `class_id` a `user_id`; odeslání do databáze bylo blokováno.
- Škola: všechny 3 školy + „Bez školy“, simulované přiřazení i odebrání s read-back na 1280/390 px.
- Dialog třídy i detail uživatele bez vlastního vodorovného přetečení a bez `pageerror`. Původní široká tabulka uživatelů na pozadí nadále rozšiřuje stránku na mobilu.

## Neověřeno
- Ostrý UPDATE školy ani INSERT členství se kvůli zákazu změn dat neprovedl; průchod je ověřený jen se simulovanou odpovědí a čtením stávajících RLS pravidel.
- Všech 24 obrazovek nebylo jednotlivě vizuálně projetých; ověřeny jsou sdílená logika, cílené regrese a kritické dialogy.
- Fyzický telefon a publikovaná verze nebyly kontrolovány.

## Kredity
- Naměřený zůstatek na začátku požadavku: **23,30**; před závěrečným committe m: **12,63** kreditu.
- Orientační náklad tohoto požadavku: **10,67** kreditu. Bezpečná hranice 8 kreditů nebyla překročena.
