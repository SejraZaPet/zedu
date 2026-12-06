# České řazení a zobrazení jmen žáků — 6. 12. 2026

## Rozsah a zákazy

- Zpracováno před A/B/C/E; tyto etapy nebyly zahájeny ani změněny.
- Bez publikace, nasazení serverových funkcí, SQL, migrací, změn RLS/GRANT a zásahu do `AGENTS.md`.
- Žádná skutečná data ani oprávnění se nezměnila. Prohlížečové zápisy byly pouze maketované.

## Změněno

### Sdílená logika

- Nový `src/lib/student-name.ts` obsahuje `studentSortKey`, `compareStudents`, `formatStudentName`, `normalizeStudentName` a čtení strukturovaných jmenných polí.
- Řazení používá `Intl.Collator("cs", { usage: "sort", sensitivity: "base" })`: příjmení, jméno, e-mail a deterministické ID jako poslední shoda.
- Zobrazení je „Příjmení Jméno“. Prázdné příjmení použije e-mail, jinak „Žák“, a řadí se za všechna vyplněná příjmení.
- Staré výstupy `display_name`/`name` ve tvaru „Jméno Příjmení“ jsou pouze kompatibilní nouzový fallback. Kde je to možné, načítá se skutečné `first_name`, `last_name` a `email` z profilů.
- Nový `src/lib/practice-student-names.ts` sdíluje načtení profilových jmen pro starý `practice_rotation_roster`; nemění RPC ani oprávnění.

### Deník praxe

- `StudentPracticeFields`: obory žáků řazené podle příjmení a zobrazené „Příjmení Jméno“.
- `WorkplaceStudents` a `workplace-students.ts`: výběr žáků, aktuální žáci i historie přiřazení.
- `PracticeRotationsManager`: roster, výběr žáka, historie přiřazení a všechna zobrazená jména.
- `PracticeReviewQueue`: fronta hodnocení podle příjmení, potom týdne a ID.
- `PracticeReports`: filtr žáka, souhrn, denní přehled a řádky předané tisku/PDF podle příjmení, potom data a času.
- `PracticeWorkplaceInvitation`: seznam na pracovišti i nadpis detailu žáka.
- Školní QR/PIN list záměrně zůstal bez jmen žáků, jak vyžaduje pravidlo soukromí.

## Ověřeno

- **155/155 testů ve 14 souborech** v Node prostředí: české řazení, profilová jména, obory, pracoviště, turnusy, fronta, přehledy, portál a školní izolace.
- Konkrétně prošlo: Čapek před Dvořákem, Chalupa po Hrubém, Šimek po Sokolovi, stejná příjmení podle jména, mixed case a prázdná příjmení na konci.
- Cílený ESLint všech dotčených TS/TSX souborů a `git diff --check` bez chyby.
- Automatické sestavení: **build OK**.
- Prohlížeč **1280/390 px**, bez skutečných zápisů:
  - přehled, tiskový náhled a stažené PDF bez fotografií;
  - fronta hodnocení, zápis/oprava v maketě a čtení historie;
  - obory a pracoviště: třídní bez přiřazovacích práv, OV pouze vlastní obor, maketované uložení a read-back;
  - portál: přesné pořadí `Čapek, Dvořák, Hrubý, Chalupa, Sokol, Šimek`, e-mail bez příjmení na konci, detail „Čapek Jan“;
  - žádné `pageerror` ani vodorovné přetečení.

## Neověřeno a rizika

- Nový stav nebyl publikován; ostrá veřejná adresa po této změně nebyla ověřena. Fyzický tisk PDF nebyl proveden.
- Skutečné databázové zápisy nebyly potřeba a neproběhly. Prohlížeč používal autorizovanou relaci a maketované odpovědi.
- Staré výstupy portálu a `practice_workplace_student_data`, které vracejí pouze spojené `name`, nemohou spolehlivě poznat víceslovné příjmení. Fallback použije poslední slovo. Plná podpora takových jmen by vyžadovala doplnění `first_name`/`last_name` pouze do těchto nových funkcí; v tomto kroku nebyla databáze změněna.
- První širší testovací běh měl 113 prošlých kontrol a čtyři nespuštěné soubory kvůli známému chybějícímu `canvas.node`. Opakování všech 14 čistých logických souborů v Node prostředí prošlo 155/155; nešlo o selhání testovaných pravidel.

## Dalších 24 seznamů mimo deník — pouze inventura, bez změn

Počet překračuje stanovenou hranici, proto nebyl proveden velký refaktor. Řádky obsahují současné chování a bezpečnou hranici případné navazující etapy.

| # | Místo | Současné chování / doporučení |
|---|---|---|
| 1 | `src/pages/TeacherClassDetail.tsx:164-181,441-444` | Seznam žáků třídy bez explicitního řazení, jméno před příjmením; vhodné pro centrální funkci. |
| 2 | `src/components/admin/ClassMembersDialog.tsx:92-94,304` | Členové třídy řazeni databázově podle příjmení, zobrazení jméno před příjmením. |
| 3 | `src/components/admin/ClassMembersDialog.tsx:101-102,382` | Výběr dostupných žáků podobně podle databázového příjmení. |
| 4 | `src/pages/TeacherSubjectClass.tsx:1871-1887` | Výsledky žáků ve třídě v pořadí `members`, jméno před příjmením. |
| 5 | `src/pages/TeacherSubjectClass.tsx:1956-1978` | Rozbalené výsledky učebnice/lekcí stejně; neměnit `activity_index`. |
| 6 | `src/pages/TeacherSubjectGroups.tsx:163-181` | Výběr žáků skupiny řadí celý text „Jméno Příjmení“. |
| 7 | `src/components/assignments/AssignmentRecipientsPicker.tsx:41-46,81` | Příjemci úlohy už „Příjmení Jméno“, řazení celého textu. |
| 8 | `src/components/teacher/TeacherEvaluationPanel.tsx:65-67,143-144,255` | Výběr žáka hodnocení řadí „Jméno Příjmení“. |
| 9 | `src/components/notifications/NotificationComposer.tsx:101-109,395` | Příjemci žáci řazeni spojením příjmení+jména; vhodné sjednotit tie pravidla. |
| 10 | `src/components/admin/AssignmentDetailDialog.tsx:333,597-613` | Výsledky žáků řazeni jen příjmením; chybí centrální shody. |
| 11 | `src/components/admin/AssignmentResultsDashboard.tsx:289,548,579` | Přehled řazený jen příjmením; náhled má jméno před příjmením. |
| 12 | `src/components/classroom/PeopleTools.tsx:63-65,88` | Docházka/nástroje řadí celý text „Jméno Příjmení“; ručně zadané pořadí zachovat. |
| 13 | `src/components/classroom/PeopleTools.tsx:109`, `src/lib/classroom-tools.ts:33-39` | Náhodně vytvořené skupiny; neměnit náhodné přiřazení abecedou. |
| 14 | `src/pages/TeacherSubjectClass.tsx:1782-1786`, `src/components/teacher/QuickRecognitionCard.tsx:60,95-104` | Rychlé pochvaly používají iniciály a samotné jméno; změna je UX rozhodnutí. |
| 15 | `src/pages/TeacherAssignments.tsx:971-980,1058,1590,1636` | Cíloví žáci „Příjmení Jméno“, ale pole používá i skupinový/indexový algoritmus; audit před změnou. |
| 16 | `src/lib/grading-review.ts:154,170-172`, `src/pages/TeacherReviewQueue.tsx:599` | Ke kontrole záměrně od nejnovějšího odevzdání; případně jen formát jména. |
| 17 | `src/components/admin/ClassResultsManager.tsx:381,583` | Žebříček podle `avg_success`; neměnit na abecední. |
| 18 | `src/components/admin/ClassResultsManager.tsx:660,675` | Rozbalené lekce; `activity_index` není řazení žáků. |
| 19 | `src/pages/TeacherTextbooks.tsx:246-248,971` | Zápis žáků do učebnice od nejnovějšího `enrolled_at`; zachovat workflow. |
| 20 | `src/pages/TeacherResults.tsx:417-447` | Přehledové CSV řadí „Jméno Příjmení“; vhodné řadit strukturovaně před CSV projekcí. |
| 21 | `src/pages/TeacherResults.tsx:450-467` | Detailní CSV řadí datum; případně jen formát jména, ne abecední pořadí pokusů. |
| 22 | `src/components/teacher/ClassBulkActions.tsx:138-154` | Souhrnné CSV má oddělené sloupce Jméno/Příjmení; schéma zachovat. |
| 23 | `src/components/teacher/ClassBulkActions.tsx:156-173` | Detailní CSV v pořadí pokusů; neprovádět blanket abecední řazení. |
| 24 | `src/components/admin/AssignmentResultsDashboard.tsx:314-321` | CSV dědí pořadí #11; oddělené sloupce zachovat. |

Dodatečná hranice: `src/lib/generate-login-cards.ts` je obecný tisk pro smíšené uživatele, nikoli jen žáky; neměnit globální pořadí ani HTML escaping.

### Otázka ke schválení další etapy

Mohu v samostatném kroku sjednotit pouze běžné rostery/výběry #1–12 a přehledové CSV #20 (plus navazující export #24), aniž bych změnila žebříčky, náhodné skupiny, časové fronty, pořadí pokusů nebo exportní schémata?

## Commit a kredity

- Výsledek se ukládá jako jeden samostatný commit; hash je uveden v závěrečném hlášení.
- Průběžná naměřená spotřeba tohoto požadavku před závěrečnou odpovědí: **10,34 kreditu**.
- Zůstatek pracovního prostoru: **42,57 kreditu**.
