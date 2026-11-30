# Jednotné „Komu a kdy zveřejnit“ – analýza a návrh

Jen analýza. Kód, databáze, RLS, SQL ani AGENTS.md se nemění, nic se nenasazuje.

## A) Inventář (ověřeno čtením kódu a schématu)

| Místo | Soubor | Popisky / pořadí polí | Zapisuje do | Stavy | Pravidla |
|---|---|---|---|---|---|
| Lekce ze školní učebnice | `admin/LessonAssignments.tsx` (v `LessonEditorSheet`, `TeacherTextbookLessonEditorSheet`; dále `TextbooksManager`, `TeacherTextbooksManager`) | „Umístění v učebnicích“; Předmět/Ročník/Téma v řádku jen placeholdery → Komu zobrazit (Celému ročníku/Konkrétní třídě/Skupině) → Období → Rozsah (Jeden ročník/Celé studium oboru) → stav; „Přidat umístění“ dole | `lesson_topic_assignments` (topic_id povinné, sort_order) | published / scheduled (+ `scheduled_publish_at`) | kontrola duplicit `lesson-placement-conflict`, min. 1 umístění |
| Lekce z učitelské učebnice | `admin/LessonPlacementEditor.tsx` (`savePlacements`) | „Umístění lekce“; štítky drobečků; popisky nad poli; Téma volitelné („— Bez tématu —“); „Stav publikování“; „Přidat umístění“ nahoře; pod tím Témata ŠVP | `lesson_placements` (subject_slug, grade_number, topic_id null) | published / scheduled | delete+insert celé sady |
| Pracovní list – zveřejnění | `pages/WorksheetEditor.tsx` | přepínač publikovat / naplánovat / koncept | `worksheets.status`, `scheduled_publish_at`, `show_in_lesson` | draft / scheduled / published | — |
| Pracovní list – zadání | `worksheet/PublishWorksheetDialog.tsx` | „Zadat žákům“: Způsob zadání → třída/skupina → Termín odevzdání (Nepovinné) → „Zobrazit žákům u lekce“ | `assignments` insert/update | dle úkolu | detekce existujícího úkolu |
| Úkoly / materiály / oznámení | `pages/TeacherSubjectClass.tsx`, `TeacherAssignments.tsx`, `assignments/AssignmentTargetsPicker.tsx` („Třídy a skupiny“, „Termín odevzdání“, „Zveřejnit“) | | `assignments` + `assignment_recipients` | draft / scheduled / published (`assignment-status.ts`) | `settings.kind`, `lateUntil`, `visibleUntil`, `pinned` (`assignment-kind.ts`, `KIND_FIELDS`) |
| Plán pro třídu (test v kalendáři) | `calendar/PlanForClassFields.tsx` | Název* → Třída nebo skupina* → Předmět → Termín* → Lekce → Poznámka | `assignments` (`settings.plan`, `planned-assignment.ts`) | published | bez obsahu |
| Hromadné akce třídy | `teacher/ClassBulkActions.tsx` | | `assignments` | | |
| Zeď třídy | `class-wall/*` | | `assignments.settings` | draft→published | komentáře |
| Učebnice třídě | `admin/ClassTextbooksDialog.tsx` | „Přidat učebnici“: Globální / Mé | `class_textbooks` (bez stavu, bez období) | žádné | — |
| Učebnice skupině | `pages/TeacherSubjectGroups.tsx` | | `subject_group_textbooks` | žádné | — |
| Notifikace | `notifications/NotificationComposer.tsx` | Cílová skupina → Třídy → Název* → Text → Odkaz → naplánování | `notification_broadcasts` (RPC, `scheduled_at`) | draft/scheduled/sent | fan-out pg_cron |
| Sdílení obsahu | `lib/content-shares.ts` | | `content_shares`, kopie do `lesson_placements` | | |
| Prezentace / živá hra | `pages/TeacherPresentations.tsx` | žádný výběr třídy; spuštění vytvoří `game_sessions` (status lobby) | `game_sessions` | lobby/playing/finished | přístup kódem |

Pozn.: Neověřila jsem do detailu pořadí polí v `TeacherSubjectClass` (formulář úkolu) a `NotificationComposer` – první krok etapy 1 je je přesně zmapovat.

## B) Sdílená komponenta `AudienceScheduleFields` („Komu a kdy zveřejnit“)

Jednotné pořadí (sekce, každá volitelně zapínaná podle místa):
1. **Kde** – Předmět → Ročník → Téma (popisky nad poli, téma u školní učebnice povinné, jinde volitelné)
2. **Komu** – Celému ročníku / Třídě / Skupině (+ vyhledávací výběr; u úkolů i výběr žáků)
3. **Období** – Celý školní rok / 1. / 2. pololetí
4. **Rozsah platnosti** – Jeden ročník / Celé studium oboru
5. **Kdy** – Stav: Koncept / Naplánováno (datum a čas) / Zveřejněno, s jednou nápovědou „Co uvidí žáci“
6. **Termíny** (jen úkoly) – Termín odevzdání, pozdní odevzdání do, viditelné do

Společné: Komu, Stav (+ naplánované datum), popisky, vzhled.
Vlastní: Kde/Téma (lekce), Období + Rozsah (lekce), Témata ŠVP (jen učitelská lekce, zůstává pod komponentou jako slot), Termíny a druh (úkoly), Odkaz/text (notifikace), stav vůbec chybí u učebnic třídě.

Vzhled: karta na umístění, záhlaví se shrnutím („7. ročník · Zlomky · 7.A · Zveřejněno“), na 390 px pole pod sebou, na desktopu 2–3 sloupce; „Přidat umístění“ vždy dole; stav jako segmentovaný přepínač.

Technicky: komponenta je čistě prezentační, pracuje s neutrálním modelem `{subject, grade, topicId, audience, classId, groupId, term, scopeAllGrades, status, scheduledAt}` a dvěma adaptéry `toLessonTopicAssignment/fromLessonTopicAssignment` a `toLessonPlacement/fromLessonPlacement`. Ukládání zůstává ve stávajícím kódu.

## C) Etapy

1. **Jen UI, lekce (nejvíc vidět):** vytvořit komponentu + adaptéry, nahradit vnitřek `LessonAssignments` i `LessonPlacementEditor`; exporty, props a ukládání beze změny. Stejný nadpis „Umístění a zveřejnění lekce“.
2. **Jen UI, úkoly a listy:** sekce Komu + Kdy do `PublishWorksheetDialog`, `AssignmentTargetsPicker`, formuláře úkolu a `PlanForClassFields` (adaptér na `assignments` + `settings`).
3. **Jen UI, notifikace a učebnice třídě:** jen sekce Komu (bez stavu, protože tabulky ho nemají).
4. **Volitelně, vyžadovalo by SQL (jen popis):** sloučení `lesson_topic_assignments` a `lesson_placements` do jedné tabulky nebo pohledu; stav/období pro `class_textbooks`; vazba prezentace→třída. Nedoporučuji teď – vysoké riziko pro RLS a viditelnost žáků.

## D) Rizika a testy

- Riziko: adaptér změní výchozí hodnotu (např. chybějící `status` = published, `school_term` = full_year, téma null vs. povinné). Test: round-trip `from→to` pro každý adaptér musí vrátit identický řádek, včetně starých řádků bez klíčů.
- Riziko: změna pořadí/ID při uložení (`sort_order`, delete+insert). Test: snímek dat před/po uložení beze změny = stejné pole řádků.
- Viditelnost žáků: test, že pro stejné vstupy vznikne stejný payload jako dnes (golden payload z dnešních komponent).
- Stávající testy (`lesson-assignment-subject-options`, `assignment-kind-fields`, `PublishWorksheetDialog.test`, `planned-assignment`) musí projít beze změny.
- Prohlížeč 390×844 a 1280×800: obě lekce, list, úkol; žákovský pohled na stejnou lekci před a po.
- Riziko UX: učitelé zvyklí na dnešní rozložení; zachovat stejné texty voleb.

## Co potřebuji od Tyny rozhodnout

1. Jednotný nadpis: „Umístění a zveřejnění“, „Komu a kdy zveřejnit“, nebo jiný?
2. Má být Téma u lekcí školní učebnice dál povinné a u učitelských volitelné?
3. Má mít i lekce stav „Koncept“ (dnes jen Publikováno/Naplánováno)? To by byla změna chování.
4. Pořadí: začít „Kde“ (předmět/ročník/téma), nebo „Komu“?
5. Rozsah etap: jen lekce teď, nebo hned i úkoly a listy?
6. Mají učebnice třídě / prezentace dostat stav a období? (vyžadovalo by SQL)
