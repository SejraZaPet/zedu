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
- `time_from`, `time_to` (nepovinné; část dne, jen pro `class_away` a `distance`); pro distanční výuku jednotlivých hodin vazba `slot_id` v cílech, `away_label` (např. „Lyžařský kurz“).
- `class_away` vyžaduje `scope = classes` (kontrola triggerem) a aspoň jeden cíl.
- `title`, `date_from`, `date_to` (včetně; jednodenní = stejné datum), `note`.
- `scope`: `school` | `classes`; vazební tabulka `school_day_override_targets (override_id, class_id | group_id | class_slot_id)`; `class_slot_id` jen pro `distance`. Bez pole pro odkaz na online schůzku.
- `source`: `manual` | `cz_preset`, `created_by`, `created_at`, `updated_at`.
- Kontrola `date_to >= date_from` triggerem; index `(school_id, date_from, date_to)`.
- RLS: zápis jen school_admin dané školy a systémový admin (učitelé nezapisují); čtení přes SECURITY DEFINER RPC `my_school_days(from, to)` vracející data, typ, název i poznámku/důvod, pro učitele, žáky i rodiče (pro rodiče přes `parent_student_links`). Demo: RESTRICTIVE `demo_guard_*`/`demo_iso` jako u ostatních tabulek.
- Proč ne `school_calendar_events`: ta nese časové události a připomínky, rozsah tříd tam není; oddělená tabulka nemění chování existujících událostí. Do kalendáře se volna zobrazí jako celodenní pruh čtením z nové RPC, nic se nekopíruje k uživatelům („zápis všem“ = zobrazení, ne duplicitní řádky).

České svátky: čistá funkce `cz-public-holidays.ts` (pevná data + Velký pátek a Velikonoční pondělí výpočtem). Tlačítko „Předvyplnit svátky pro školní rok“ vloží řádky `source=cz_preset`, admin je může upravit nebo smazat. Prázdniny (včetně jarních) zadává admin ručně, bez výběru okresu.

## c) UI v administraci školy
- Nová záložka v `SchoolAdmin.tsx`: „Školní rok a volna“.
- Výběr školního roku, roční kalendář/seznam s barevnými typy, tlačítko „Přidat volno / distanční výuku“ (dialog: typ, název, od–do, rozsah celá škola / vybrané třídy a skupiny / u distanční výuky i jednotlivé hodiny, poznámka viditelná žákům i rodičům). Záložka dostupná jen adminovi školy. Bez e-mailových a push upozornění.
- „Předvyplnit české svátky“ s náhledem před uložením; upozornění na kolize (např. distanční výuka přes svátek).
- Mobil 390 px: seznam místo mřížky.

- Typ „Třída mimo školu“: v dialogu povinný výběr tříd/skupin, od–do, přepínač „Jen část dne“ s časem od–do, název akce. Seznam umí filtr podle třídy.

## d) Rozsah
- Výchozí celá škola; volitelně vybrané třídy/skupiny (vazební tabulka).
- Učitel: den je volný, pokud volno platí pro třídu/skupinu dané hodiny; osobní hodiny bez třídy se řídí celoškolním volnem.
- Učitel ve více školách: volno platí jen pro hodiny tříd/skupin dané školy.
- Priorita: volno > distanční > normální; školní volno přebíjí i učitelovy výjimky (výjimka v ten den se jen skryje, nesmaže).

### Třída nebo skupina mimo školu (`class_away`)
- Žák dotčené třídy/skupiny: hodiny v daném čase se nezobrazí, místo nich pruh „Lyžařský kurz“; nepočítají se do plánování ani termínů.
- Učitel: hodiny s touto třídou zůstanou v kalendáři, ale přeškrtnuté se štítkem „Třída nepřítomna – Lyžařský kurz“; nic se nemaže.
- Učitel s více třídami: platí jen pro hodiny, jejichž `class_id`/`group_id` je v cílech. Ostatní hodiny beze změny. Uvolněná hodina se jen označí, bez nabídky jiné činnosti.
- Skupina se chová jako třída a pravidla se řídí členstvím: hodina odpadne jen žákům, kteří jsou mimo školu; ostatním členům zůstane. Učitel vidí hodinu s označením „část žáků nepřítomna (7.A)“, plně přeškrtnutou jen, když chybí všichni členové.
- Část dne: označí se jen hodiny překrývající zadaný čas.
- Nejde o absenci: typ je výslovně „školní akce“, žák není veden jako nepřítomný ani omluvený. Až vznikne docházka, tyto dny se do ní zapíšou jako „školní akce“, odděleně od omluvené a neomluvené absence.
- Žák, který na akci nejede: v první verzi ručně; později výjimka pro jednotlivé žáky (čeká na potvrzení Tyny).

## e) Dopady
- Rozvrh učitele/žáka/rodiče: hodiny ve volný den se nezobrazí, místo nich celodenní pruh „Prázdniny/Svátek…“. Distanční: hodiny se zobrazí se štítkem „Distančně“ a pruhem dne.
- Plánování hodin: `nextOccurrenceDate`, `PlanForClassFields` přeskočí volné dny. Plán, který připadne na nově zadané volno, se nemaže ani nepřesouvá sám; učitel dostane nabídku „Přesunout na další hodinu stejné třídy“ a přesun proběhne až po jeho potvrzení.
- Termíny úkolů: nic se neposouvá; při zadávání upozornění „Termín připadá na volno“, značka termínu v kalendáři zůstává.
- `TodayWidget`, `UpcomingScheduleChanges`, nadcházející testy: přebírají stejnou vrstvu.
- Třída mimo školu: termín úkolu v těchto dnech u dotčených žáků vyvolá upozornění učiteli; rodič vidí pruh akce včetně poznámky v kalendáři dítěte (`ChildScheduleWidget`), bez notifikace.
- Rezervace místností: volitelně upozornění.
- Docházka/deník: v aplikaci nejsou, bez dopadu.
- Exporty (PDF rozvrhu `generate-pdf`): ověřit, zda kreslí rozvrh na data.

## f) Etapy a rizika
1. Etapa 1: čistá logika `school-days.ts` (rozsah, priorita, svátky) + testy; bez DB.
2. Etapa 2: migrace tabulek + RPC (po schválení SQL).
3. Etapa 3: admin UI záložka.
4. Etapa 4: aplikace v kalendářích učitele, žáka, rodiče a widgetech; štítek Distančně (škola, třídy/skupiny, jednotlivé hodiny).
4b. Třída mimo školu: označení hodin učitele, pravidla podle členství, části dne.
5. Etapa 5: plánování (přeskakování, nabídka přesunu s potvrzením) a upozornění u termínů.
6. Později: výjimka pro jednotlivé žáky u třídy mimo školu (po potvrzení Tyny).
Rizika: rozdílné časové pásmo (vše jako data v Praze), mnoho míst rozvinutí rozvrhu (sdílená funkce + test), školy bez admina, učitelé ve více školách, žáci bez školy, výkon načítání (jedna RPC na rozsah dat), demo izolace.

## Rozhodnutí (Tyna, 3. 12. 2026)
1. Termín úkolu ve volný den: jen upozornit, nic se neposouvá; značka termínu zůstává.
2. Volno, distanční výuku i třídu mimo školu zadává jen admin školy.
3. Žáci i rodiče vidí poznámku/důvod.
4. Jarní prázdniny se zadávají ručně; české státní svátky předvyplní tlačítko.
5. Distanční výuka: celá škola, vybrané třídy/skupiny i jednotlivé hodiny; bez odkazu na online schůzku.
6. Žádné e-mailové ani push upozornění při vytvoření.
7. Plán hodin na nově zadaném volnu: nabídnout přesun na další hodinu stejné třídy s potvrzením učitele; nic automaticky.
8. Učitel ve více školách: volno platí jen pro hodiny dané školy.
9. Žáci, kteří na akci nejedou: v první verzi ručně, později výjimka pro jednotlivé žáky.
10. Skupina se chová jako třída; hodina odpadne jen členům mimo školu.
11. Uvolněná hodina bez nabídky jiné činnosti.
12. Rodiče: akce v kalendáři dítěte bez notifikace.

## Otevřená otázka
- Bod 9: potvrzení Tyny, zda a kdy přidat výjimku pro jednotlivé žáky.
