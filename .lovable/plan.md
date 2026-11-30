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

---

# Část 2: „Začít na nové stránce“ v pracovním listu – analýza a návrh

Jen návrh, bez změn kódu a databáze.

## Současný stav (ověřeno čtením)

- `src/lib/worksheet-editor-pagination.ts` (47 řádků): `paginateWorksheetEditorItems(items, heights, opts)` plní stránky podle výšek; nová stránka jen při přetečení; jediná přerostlá položka dostane `hasOversizedItem`. Volá ji `WorksheetEditor.tsx` (ř. ~863).
- Náhled/tisk/PDF: `worksheet-print-renderer.ts` vykreslí položky jako `<div class="ws-item">` (ř. ~1494) bez ID; skript v `worksheet-pdf-export.ts` (ř. ~85–140) po načtení písem přesouvá `.ws-items > *` do nových `.ws-page` při přetečení, klíč/blok učitele vždy na poslední novou stránku. CSS má `break-after: avoid` u promptu a nadpisů, `break-inside: avoid` u `.ws-item`.
- `WorksheetItem` (`worksheet-spec.ts` ř. 151) – rozšiřitelné volitelné pole; JSON schéma (ř. ~385) vyjmenovává povinná pole, ověřit `additionalProperties`.
- Operace s položkami v editoru: `insertItem`, `addItem`, `addItemFromLessonActivity`, `moveItem`, úprava přes `updateSpec`.

## Návrh

Pole `pageBreakBefore?: boolean` na `WorksheetItem`. Chybí = dnešní chování. Žádná samostatná položka, žádná změna DB (spec je JSON ve `worksheets.spec`).

Jedno sdílené pravidlo `shouldBreakBefore(item, isFirstOnPage)` v novém malém modulu (např. `worksheet-page-breaks.ts`), použité editorem i tiskovým skriptem (do skriptu vložené jako data atribut, logika zrcadlená + test).

Pravidla:
1. Na první položce stránky (i první položce listu) se ignoruje – nikdy prázdná stránka.
2. Nadpis před položkou se zlomem: nadpis (`section_header`) těsně nad zlomem se přesune s ní? – **otázka pro Tynu**; návrh: zlom na nadpisu přesune nadpis i to, co pod ním (už dnes `break-after: avoid`).
3. Přerostlá položka se chová jako dnes.
4. Klíč řešení a blok učitele beze změny (vždy nová poslední stránka); příznak se do klíče nepropisuje.

## Kde se mění

| Oblast | Soubor | Změna |
|---|---|---|
| Typ + schéma | `worksheet-spec.ts` | `pageBreakBefore?: boolean` v typu a JSON schématu |
| Editor položky | `WorksheetEditor.tsx` (karta položky, ř. ~2900/3714) | přepínač „Začít na nové stránce“ u každé položky, zápis přes `updateSpec` (undo, autosave) |
| Pruh v editoru | `WorksheetEditor.tsx` | čárkovaný pruh „Nová stránka“ mezi stránkami vzniklými zlomem; klik = vypnout příznak |
| Stránkování editoru | `worksheet-editor-pagination.ts` | před vložením: `if (item.pageBreakBefore && current.length) flush()`; vracet i `startsByBreak` pro pruh |
| Tisk/náhled | `worksheet-print-renderer.ts` | `data-page-break-before="1"` na `.ws-item`; CSS `break-before: page` jen pro nativní tisk mimo `ws-preview-paginated` |
| PDF/náhled A4 | `worksheet-pdf-export.ts` skript | před měřením: má-li položka atribut a stránka už obsah → `makePage` |
| Studentská verze | `toStudentPrintSpec` | ověřit, že pole zachová |
| Varianty A/B | `worksheet-spec.ts` (generování variant, ř. ~860–1026) | při míchání pořadí: zlom drží položka, ne pozice – **otázka pro Tynu** |
| Duplikace / kopie listu | `copied_from_worksheet_id` cesty, `insertItem` | kopírovat pole (spread zachová), nová položka bez příznaku |
| Import z lekce / AI | `addItemFromLessonActivity`, `activity-ai-normalize`, edge `generate-*-worksheet`, `worksheet-block-refine` | AI pole negeneruje; při regeneraci/úpravě bloku AI příznak z původní položky zachovat (merge, ne nahrazení) |
| Pracovní list v sešitu | `worksheet-notebook.ts` | používá pageIndex/pageCount z tisku → zlom změní počet stránek; ověřit obnovu rozpracovaných stránek |

## Rizika

- Rozjetí editoru a tisku (dva algoritmy) → sdílené pravidlo + testy obou.
- Ztráta příznaku při AI regeneraci bloku, normalizaci nebo validaci, která pole zahodí.
- Sešit: existující práce žáka navázaná na čísla stránek se posune, když učitel přidá zlom po zadání – návrh: upozornění u přepínače, pokud list už má odevzdání.
- Míchání variant může dát zlom doprostřed nevhodné posloupnosti.

## Testy

- `worksheet-editor-pagination`: zlom na 1. položce ignorován; zlom uprostřed vytvoří novou stránku; více zlomů za sebou nevytvoří prázdnou stránku; přerostlá položka beze změny; bez příznaků identické s dneškem.
- Print renderer: položka s příznakem má atribut, bez příznaku nemá.
- PDF skript (jsdom s mock výškami nebo Playwright): stejný počet stránek a stejné ID na stránkách jako editor.
- Spec: round-trip uložení/načtení, duplikace, studentská verze, AI merge zachová pole.

## Ověření v prohlížeči

List s nadpisem „Zadělávání“ uprostřed, zapnout přepínač → v editoru pruh a nová stránka; náhled A4 (`ws-preview-paginated`) – nadpis nahoře 2. strany; tisk do PDF – stejný počet stran; vypnutí kliknutím na pruh; 1280×800 a 390×844.

## Etapy

1. Pole ve specifikaci + stránkování editoru + přepínač a pruh + testy.
2. Náhled A4, tisk, PDF + test shody s editorem.
3. Zachování při AI regeneraci, kopii, variantách, sešitu + testy.

## Co potřebuji od Tyny rozhodnout (část 2)

1. Má zlom na nadpisu automaticky platit i pro nadpis nad zvolenou položkou (posunout „Zadělávání“ spolu s první otázkou pod ním, i když je přepínač na otázce)?
2. Varianty s mícháním: drží zlom položka (doporučuji), nebo místo v pořadí?
3. Smí učitel měnit zlomy u listu, který už žáci vyplňují v sešitu?
4. Text přepínače: „Začít na nové stránce“ – OK?
