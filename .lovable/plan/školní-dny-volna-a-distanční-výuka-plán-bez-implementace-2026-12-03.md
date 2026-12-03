# Školní dny volna a distanční výuka – plán (bez implementace)

## a) Kde dnes vzniká rozvrh a kalendář
- Stálý rozvrh tříd/skupin: `class_schedule_slots` (den v týdnu, čas, parita, `valid_from/valid_to`), správa v `ClassScheduleDialog.tsx`, `ClassScheduleSummary.tsx`.
- Osobní rozvrh učitele: `teacher_schedules.data` (JSON) + `teacher-schedule-store.ts` → `expandTeacherSchedule()` rozvine hodiny na konkrétní data.
- Rozvrh žáka: `student-schedule.ts` (`fetchStudentScheduleData`), změny přes definer RPC `student_schedule_changes` a `mergeStudentScheduleChanges()`.
- Dočasné změny: `schedule_exceptions` + `schedule-exception-store.ts` (`mergeExceptions`, `isLessonNotHeld`) – slučují se až při zobrazení.
- Školní události: `school_calendar_events` (school_id, celodenní, opakování), panel `SchoolCalendarPanel.tsx`.
- Zobrazení: `TeacherCalendar.tsx`, `StudentCalendar.tsx`, `CalendarWeekGrid.tsx`, `TodayWidget.tsx`, `UpcomingScheduleChanges.tsx`, `ChildScheduleWidget.tsx` (rodič), `DeadlineMarker.tsx` + `calendar-deadlines.ts`.
- Plánování hodin: `TeacherLessonPlanEditor.tsx`, `PlanForClassFields.tsx`, `planned-assignment.ts`, `schedule_plan_occurrence_links`, `nextOccurrenceDate()`.
- Docházka a třídní kniha (deník) v aplikaci dnes neexistují (hledání nic nenašlo), takže tam dopad není.

Upravit je potřeba: jedna nová sdílená vrstva „školní kalendář dnů“, aplikovaná po rozvinutí rozvrhu, ve všech výše uvedených místech (stejně jako dnes výjimky).

## b) Datový model (návrh migrace, ke schválení)
Nová tabulka `school_day_overrides`:
- `id`, `school_id` (FK schools), `kind`: `holiday` (prázdniny) | `director_day` (ředitelské volno) | `public_holiday` (státní svátek) | `distance` (distanční výuka) | `class_away` (třída/skupina mimo školu: lyžák, zájezd, exkurze, praxe) | `other_off`.
- `time_from`, `time_to` (nepovinné; část dne, jen pro `class_away` a `distance`), `away_label` (např. „Lyžařský kurz“).
- `class_away` vyžaduje `scope = classes` (kontrola triggerem) a aspoň jeden cíl.
- `title`, `date_from`, `date_to` (včetně; jednodenní = stejné datum), `note`.
- `scope`: `school` | `classes`; vazební tabulka `school_day_override_targets (override_id, class_id | group_id)`.
- `source`: `manual` | `cz_preset`, `created_by`, `created_at`, `updated_at`.
- Kontrola `date_to >= date_from` triggerem; index `(school_id, date_from, date_to)`.
- RLS: zápis jen school_admin dané školy a admin; čtení přes SECURITY DEFINER RPC `my_school_days(from, to)` vracející jen data, typ a název (bez poznámek), pro učitele, žáky i rodiče (pro rodiče přes `parent_student_links`). Demo: RESTRICTIVE `demo_guard_*`/`demo_iso` jako u ostatních tabulek.
- Proč ne `school_calendar_events`: ta nese časové události a připomínky, rozsah tříd tam není; oddělená tabulka nemění chování existujících událostí. Do kalendáře se volna zobrazí jako celodenní pruh čtením z nové RPC, nic se nekopíruje k uživatelům („zápis všem“ = zobrazení, ne duplicitní řádky).

České svátky: čistá funkce `cz-public-holidays.ts` (pevná data + Velký pátek a Velikonoční pondělí výpočtem). Tlačítko „Předvyplnit svátky pro školní rok“ vloží řádky `source=cz_preset`, admin je může upravit nebo smazat. Prázdniny (podzimní, vánoční, pololetní, jarní dle okresu, velikonoční, letní) jen jako návrh k potvrzení, protože jarní se liší podle okresu.

## c) UI v administraci školy
- Nová záložka v `SchoolAdmin.tsx`: „Školní rok a volna“.
- Výběr školního roku, roční kalendář/seznam s barevnými typy, tlačítko „Přidat volno / distanční výuku“ (dialog: typ, název, od–do, rozsah celá škola / vybrané třídy a skupiny, poznámka).
- „Předvyplnit české svátky“ s náhledem před uložením; upozornění na kolize (např. distanční výuka přes svátek).
- Mobil 390 px: seznam místo mřížky.

- Typ „Třída mimo školu“: v dialogu povinný výběr tříd/skupin, od–do, přepínač „Jen část dne“ s časem od–do, název akce. Seznam umí filtr podle třídy.

## d) Rozsah
- Výchozí celá škola; volitelně vybrané třídy/skupiny (vazební tabulka).
- Učitel: den je volný, pokud volno platí pro třídu/skupinu dané hodiny; osobní hodiny bez třídy se řídí celoškolním volnem.
- Priorita: volno > distanční > normální; školní volno přebíjí i učitelovy výjimky (výjimka v ten den se jen skryje, nesmaže).

### Třída nebo skupina mimo školu (`class_away`)
- Žák dotčené třídy/skupiny: hodiny v daném čase se nezobrazí, místo nich pruh „Lyžařský kurz“; nepočítají se do plánování ani termínů.
- Učitel: hodiny s touto třídou zůstanou v kalendáři, ale přeškrtnuté se štítkem „Třída nepřítomna – Lyžařský kurz“; nic se nemaže.
- Učitel s více třídami: platí jen pro hodiny, jejichž `class_id`/`group_id` je v cílech. Ostatní hodiny beze změny. Volitelně u volné hodiny nabídka „Uvolněná hodina“ (jen informace).
- Skupina složená z více tříd (např. jazyková skupina): pokud jede jen jedna třída, hodina skupiny zůstane a označí se „část žáků nepřítomna (7.A)“; plně odpadne jen, když jsou mimo všechny její třídy. Rozhodnutí podle členství.
- Část dne: označí se jen hodiny překrývající zadaný čas.
- Nejde o absenci: typ je výslovně „školní akce“, žák není veden jako nepřítomný ani omluvený. Až vznikne docházka, tyto dny se do ní zapíšou jako „školní akce“, odděleně od omluvené a neomluvené absence.
- Žák, který na akci nejede: v první etapě se řeší ručně (viz otázky); případně později výjimka pro jednotlivé žáky přes vazební tabulku žáků.

## e) Dopady
- Rozvrh učitele/žáka/rodiče: hodiny ve volný den se nezobrazí, místo nich celodenní pruh „Prázdniny/Svátek…“. Distanční: hodiny se zobrazí se štítkem „Distančně“ a pruhem dne.
- Plánování hodin: `nextOccurrenceDate`, `PlanForClassFields` přeskočí volné dny; už existující plány na volný den se nemažou, jen se zobrazí upozornění „připadá na volno“.
- Termíny úkolů: nic se automaticky neposouvá; při zadávání upozornění, že termín padá na volno. Značky termínů zůstávají viditelné.
- `TodayWidget`, `UpcomingScheduleChanges`, nadcházející testy: přebírají stejnou vrstvu.
- Třída mimo školu: termín úkolu v těchto dnech u dotčených žáků vyvolá upozornění učiteli; rodič vidí pruh akce v `ChildScheduleWidget`.
- Rezervace místností: volitelně upozornění.
- Docházka/deník: v aplikaci nejsou, bez dopadu.
- Exporty (PDF rozvrhu `generate-pdf`): ověřit, zda kreslí rozvrh na data.

## f) Etapy a rizika
1. Etapa 1: čistá logika `school-days.ts` (rozsah, priorita, svátky) + testy; bez DB.
2. Etapa 2: migrace tabulek + RPC (po schválení SQL).
3. Etapa 3: admin UI záložka.
4. Etapa 4: aplikace v kalendářích učitele, žáka, rodiče a widgetech; štítek Distančně.
4b. Třída mimo školu: označení hodin učitele, smíšené skupiny, části dne.
5. Etapa 5: plánování (přeskakování, upozornění) a upozornění u termínů.
Rizika: rozdílné časové pásmo (vše jako data v Praze), mnoho míst rozvinutí rozvrhu (sdílená funkce + test), školy bez admina, učitelé ve více školách, žáci bez školy, výkon načítání (jedna RPC na rozsah dat), demo izolace.

## Otevřené otázky pro Tynu
1. Mají se termíny úkolů ve volný den automaticky posunout, nebo jen upozornit?
2. Smí volno nastavit i učitel pro svou třídu, nebo jen vedení školy?
3. Má se rodičům a žákům zobrazovat poznámka/důvod?
4. Jarní prázdniny: má admin vybrat okres, nebo je zadá ručně?
5. Distanční výuka: celá škola, nebo i jen jednotlivé třídy/hodiny? Má mít odkaz na online schůzku?
6. Mají se posílat upozornění (e-mail/notifikace) při vytvoření volna nebo distanční výuky?
7. Co s plány hodin, které už na nový volný den připadají: jen upozornit, nebo nabídnout přesun na další hodinu?
8. Učitel ve více školách: platí volno jen pro hodiny té školy?
9. Třída mimo školu: kdo ji smí zadat (vedení, třídní učitel, organizátor akce)?
10. Mají žáci, kteří na akci nejedou, vidět normální rozvrh? Stačí to v první etapě vyřešit ručně?
11. Smíšená skupina, kde chybí jen část žáků: má hodina zůstat s označením, nebo se celá zrušit?
12. Má učitel u uvolněné hodiny dostat nabídku jiné činnosti (suplování, konzultace)?
13. Mají se rodičům posílat upozornění na akci, nebo stačí zobrazení v kalendáři?
