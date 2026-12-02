# Dokončení lekce — příčina, oprava a ověření

## Výsledek

Oprava dokončení jednotlivé lekce nevyžaduje SQL ani změnu oprávnění: existují dvě tabulky pro dva různé zdroje lekcí. Učitelské lekce se chybně zapisovaly do tabulky pro klasické lekce. Kód nově zapisuje i načítá dokončení podle skutečného zdroje, nikoli podle stránky či názvu učebnice. Databáze, uložené výsledky, dokončení, RLS a AGENTS.md nebyly změněny; nic nebylo nasazeno.

Předchozí doporučení odstranit cizí klíč `student_lesson_completions_lesson_id_fkey` není potřeba a nedoporučuji jej aplikovat. Při předchozí diagnostice jsem přehlédla již existující `teacher_lesson_completions`.

## Hláška a konkrétní cesta

Původní přesné znění v `src/lib/lesson-completion.ts`, `classifyCompletionError`, větev `23503`:

> Tvoje aktivity jsou uložené, ale dokončení této lekce se zatím nedá uložit. Řekni to prosím učiteli.

Zobrazuje ji `LessonCompletionControl` v `src/components/lesson/LessonSuccessSummary.tsx` jako červenou chybu (`role="alert"`), nikoli toast. Proto ji hledání pouze mezi toasty nebo funkcemi serveru nemuselo najít. Nejde o hlášku o odevzdání úkolu.

1. Aktivita volá `useActivityTracking.trackActivity`: INSERT do `student_activity_results` (`user_id`, `lesson_id`, `activity_index`, `activity_type`, `score`, `max_score`, případně `answers`).
2. Samostatné tlačítko konce lekce volá `saveLessonCompletion`: INSERT dokončení.
3. Před opravou vždy zapisovalo do `student_lesson_completions`, i když lekce pocházela z `teacher_textbook_lessons`.
4. Odpovídající cizí klíč dovoluje pouze `textbook_lessons(id)`. Pro učitelskou lekci zápis skončí `23503`, nedokončení není uložený „otevřený stav“: řádek dokončení prostě neexistuje.

Hláška se zobrazovala při **jakékoli** chybě 23503. Z kódu a schématu je nesprávný cíl zápisu pro učitelské lekce potvrzená chyba; bez identifikace konkrétního žáka, lekce a původní odpovědi serveru nelze zaručit, že jeho chyba neodkazovala například na chybějící profil. Konkrétní `message`, `hint` a jméno constraintu z jeho zařízení nebyly dostupné. Původní kód loguje celý objekt jako `Mark complete error:`. Dostupné místní logy neobsahovaly takovou odpověď; čtecí dotaz do databázových logů za 48 hodin nevrátil odpovídající záznamy.

Nová hláška pro 23503 neslibuje neověřené uložení aktivit:

> Lekce není označená jako dokončená: nepodařilo se ji propojit s uložením pokroku. Zkus to znovu. Pokud chyba trvá, napiš učiteli název lekce a pošli snímek této hlášky.

Má tlačítko **Zkusit znovu**. Opakování znovu ukládá pouze dokončení, ne výsledky aktivit. Nedostatečné oprávnění 42501 má vlastní vysvětlení a opakování. Při síťové chybě zůstává pokyn zkontrolovat připojení. Úspěšné potvrzení i toast nastanou až po úspěšném INSERT nebo po ověření, že řádek téhož žáka a lekce již existuje. Samotná chyba 23505 už není automatickým úspěchem.

## Podmínky a oprávnění — čtením ověřeno

| Vlastnost | Zjištění |
|---|---|
| Povinné aktivity | Na obou stránkách se vybírají viditelné bloky typu `activity` s `props.required === true`; každý musí mít dokončený index. Nevyžaduje se minimální skóre ani 100 %. |
| Termín a počet pokusů | Dokončení lekce je nekontroluje; nejde o `assignment_attempts`. |
| Role | Klasická stránka blokuje učitele/admina, učitelská učebnice nabízí žákovské tlačítko. Zápis serverově dovoluje pouze vlastní `user_id = auth.uid()`. |
| Stav lekce | Čtení obsahu filtruje publikované lekce; uzavření nemění `status` zdrojové lekce. |
| Klasické lekce | `student_lesson_completions`: FK `lesson_id → textbook_lessons(id)`; FK uživatele na `profiles(id)`. |
| Učitelské lekce | Již existující `teacher_lesson_completions`: FK `lesson_id → teacher_textbook_lessons(id)`; FK uživatele na přihlášené účty. |
| Sloupce obou tabulek | `id`, `user_id`, `lesson_id`, `completed_at`; default času a ID nastavuje databáze. |
| Jedinečnost | V obou tabulkách `UNIQUE(user_id, lesson_id)`. INSERT místo UPSERT: žádný UPDATE není potřeba ani povolen novou logikou. |
| RLS a přístup | V obou tabulkách zapnutá RLS; authenticated má SELECT a INSERT; vlastní SELECT a INSERT s kontrolou `auth.uid() = user_id`. Žádné nové politiky. |
| Další čtenáři | Admin čte obě; učitel má v učitelské tabulce čtení pro své učebnice. Rodičovská politika v učitelské tabulce chybí — kód ji neobchází. |
| Demo/preview | Tato cesta nemá zvláštní kvótu, kontrolu role nebo skupinové odevzdání; stále používá skutečné ID aktuálního účtu a stávající RLS. Bez změny demo/preview pravidel. |
| RPC/edge funkce | Dokončení jednotlivé lekce žádnou nevolá. Až po úspěchu v učitelské učebnici běží `check_course_completion({_textbook_id})` pro odznak celého kurzu; nejde o druhý krok nutný pro uzavření lekce. |

Obě stránky označují aktivitu lokálně jako hotovou ještě před dokončením asynchronního zápisu výsledku. To samo o sobě není důkaz uložení výsledků; proto chybová hláška nově netvrdí „aktivity jsou uložené“. Zpracování a oprávnění výsledků aktivit nebyla změněna.

## Posledních 48 hodin — pouze SELECT

Při diagnostice 2. 12. přibližně ve 13:26–13:29 UTC:

- `student_lesson_completions`: celkem 395, za posledních 48 hodin **0**; poslední dokončení 29. 11. 2026 ve 21:02:59 UTC.
- `teacher_lesson_completions`: celkem **0**, za posledních 48 hodin **0**.
- `student_activity_results`: 92 výsledků, 15 uživatelů, 2 herní relace; všechny mají `lesson_id = NULL` a bez `source_lesson_id`. Jde tedy o výsledky her bez identifikace lekce, ne o důkaz splnění povinných aktivit nějaké učebnice. 23 výsledků má nulové skóre.
- Neúspěšné INSERT se neukládají jako pokusy o dokončení. Z těchto tabulek **nelze spočítat odmítnuté pokusy**, zjistit jejich třídu ani určit, kolik žáků má všechny povinné aktivity a nemá dokončení. Záznamy samotných her bez lekce k tomu nelze použít.
- Společnou konkrétní lekci/třídu/roli z dostupných dat nelze doložit. Potvrzený společný technický problém je kód zapisující učitelské lekce do nesprávné tabulky.

## Pravidlo a kontrola ostatních míst

**Pravidlo pro žáka:** dokončení patří konkrétní lekci, má se uložit jen jednou, přežít nové otevření a zobrazit se všude, kde má čtenář právo vidět pokrok; uložený výsledek aktivity nesmí být zaměněn za dokončení lekce.

Všechna níže uvedená místa byla přečtena; není tím tvrzeno, že byla všechna spuštěna v prohlížeči.

| Místo | Stav po opravě |
|---|---|
| `StudentTextbookDetail.tsx` — detail, mapa, seznam a procenta učebnice | Lekce nese zdroj; INSERT a obnovení čtou správnou tabulku. Smíšená učebnice čte oba zdroje. Odstraněn duplicitní necancellovaný loader aktivit, který mohl vracet stav předchozí lekce; ovládání má klíč ID lekce. |
| `LessonPage.tsx` — klasická lekce | Používá pouze `textbook_lessons`; její čtení `student_lesson_completions` je správné, zápis využívá opravený sdílený helper. Bez změny souboru. |
| `LessonSuccessSummary.tsx` | Chyba není úspěchem; opakování je zakázané při nehotových aktivitách, ukládání či učitelské roli. |
| `useActivityTracking.ts` | Nevyužívaná alternativní metoda dokončení už vrací společný výsledek a přijímá zdroj, místo tichého INSERT do jedné tabulky. |
| `StudentProgressWidgets.tsx` | Vlastní přehled počítá oba autorizované zdroje; serverové přidávání XP nezměněno. |
| `ClassResultsManager.tsx` — přehled a detail třídy/skupiny | Obě čtecí cesty skládají oba zdroje, zachovávají omezení žáků a RLS. |
| `TeacherSubjectClass.tsx` — výsledky lekcí | Oba zdroje se stejnými filtry na žáky a povolené lekce. |
| `ParentDashboard.tsx` | Čte oba zdroje bez obejití RLS; rodič učitelská dokončení neuvidí, dokud nebude zvlášť schváleno příslušné oprávnění. |
| `check_course_completion(uuid)` | Server čte stále jen `student_lesson_completions`; odznak celého kurzu s učitelskými lekcemi zůstává omezený. SQL pouze níže ke schválení. |
| `trg_add_xp_lesson_completion()` a trigger `add_xp_on_lesson_completion` | 15 XP přes server `add_xp` se spouští pouze pro klasickou tabulku. Učitelská tabulka nemá tento trigger. Beze změn; návrh níže. |
| `school_overview_stats(uuid)` → `SchoolOverviewTab.tsx` | Serverový počet dokončení za 30 dní počítá jen klasickou tabulku; změna vyžaduje SQL. |
| `class_engagement_stats(uuid)` → `ClassEngagementCard.tsx` | Totéž pro zapojení třídy; zachovat současnou autorizaci a vyloučení preview účtů. |
| `supabase/functions` | Hledání neodhalilo jiného zapisovatele/čtenáře těchto dvou tabulek ani hlášku dokončení. Samostatný plánovaný job dokončení lekcí nebyl nalezen; relevantní automatika je výše uvedený trigger. |

## Změněné soubory

- `src/lib/lesson-completion.ts`: zdroj → tabulka, načítání smíšených dokončení, společná autorizovaná čtení pro přehledy, ověření duplicity, přesnější chyby.
- `src/pages/StudentTextbookDetail.tsx`: zdroj každé lekce, odpovídající uložení/obnova, odstranění duplicitního loaderu, oddělení stavu ovládání po přepnutí lekce.
- `src/components/lesson/LessonSuccessSummary.tsx`: stejné podmínky pro opakování jako pro původní tlačítko.
- `src/hooks/useActivityTracking.ts`: sjednocení alternativního dokončení.
- `src/components/student/StudentProgressWidgets.tsx`, `src/components/admin/ClassResultsManager.tsx`, `src/pages/TeacherSubjectClass.tsx`, `src/pages/ParentDashboard.tsx`: čtení obou tabulek přes stávající RLS.
- `src/test/lesson-completion.test.tsx`: testy obou zdrojů, filtrů, obnovení, chyby a opakování, ověřené duplicity a konzistentního stavu.
- `roadmap.md` a tento dokument: výsledek a oddělené čekání na případné schválení SQL.

## Ověření

- 27 cílených testů: dokončení po splnění, blokování při nesplnění, dvojklik, chyba/nový pokus, obnovení, správný cíl INSERT a SELECT, duplicita až po čtení, přehledy se stejnými filtry, nulové skóre neblokuje dokončenou aktivitu. Testovací prostředí mělo chybějící nepovinný nativní canvas; pro tento běh byl vypnut pouze v dočasném přednačtení v `/tmp`, bez změny závislostí aplikace.
- Automatická kontrola typů a sestavení: poslední dostupný záznam `build OK`; ruční sestavení ani typecheck nebyly spouštěny.
- Prohlížeč na skutečné komponentě `StudentTextbookDetail`, s maketou přihlášeného žáka a všech čtení/zápisů: **390×844, 820×1180, 1280×800**, vždy učitelská i klasická lekce. Žák otevřel povinný kvíz, odpověděl chybně (0/1), uložil výsledek, dokončení úmyslně selhalo 23503, stav zůstal otevřený; „Zkusit znovu“ uložilo správnou tabulku a po reloadu bylo dokončení stále vidět. Žádné skutečné síťové zápisy, žádné chyby stránky; snímky chyby a potvrzení byly zkontrolovány.
- Neověřeno: konkrétní zařízení/účet žáka, ostrý INSERT, skutečné přidělení XP/odznaku, samostatná stránka `LessonPage` v prohlížeči, všechny přehledy v reálných účtech. Nevyvolávaly se žádné skutečné zápisy ani zpětné udělování odznaků/XP.

## SQL pouze ke zvláštnímu schválení — není nutné pro tlačítko lekce

Následující samostatné kroky napravují až navazující odznaky/statistiky/rodičovské čtení/XP. **Nic z nich nebylo provedeno.** Neodstraňují cizí klíče a nedoplňují zpětně data. Před aplikací znovu zkontrolovat živé definice a schválit každý požadovaný rozsah. Nastavení, starší dokončení i už udělené odznaky zůstávají beze změn.

### A. Odznak kurzu a serverové statistiky — obě tabulky, stejná autorizace

Přesně jeden existující čtecí výraz v každé ze tří funkcí se nahradí sjednoceným zdrojem; zbytek definice, SECURITY DEFINER, autorizace, časové okno a preview filtry se nemění. Není potřeba nová tabulka ani RLS. Návrh je záměrně opatřen kontrolou shody; při jiné definici se celý blok zastaví.

```sql
DO $proposal$
DECLARE
  sig text;
  definition text;
  old_source constant text := 'FROM public.student_lesson_completions slc';
  new_source constant text := 'FROM (SELECT user_id, lesson_id, completed_at FROM public.student_lesson_completions UNION ALL SELECT user_id, lesson_id, completed_at FROM public.teacher_lesson_completions) slc';
BEGIN
  FOREACH sig IN ARRAY ARRAY[
    'public.check_course_completion(uuid)',
    'public.school_overview_stats(uuid)',
    'public.class_engagement_stats(uuid)'
  ] LOOP
    definition := pg_get_functiondef(sig::regprocedure);
    IF (length(definition) - length(replace(definition, old_source, ''))) / length(old_source) <> 1 THEN
      RAISE EXCEPTION 'Unexpected definition for %, stopping', sig;
    END IF;
    EXECUTE replace(definition, old_source, new_source);
  END LOOP;
END;
$proposal$;
```

Rollback, pouze návrat těchto čtecích výrazů (žádné mazání dokončení, odznaků ani XP):

```sql
DO $rollback$
DECLARE
  sig text;
  definition text;
  old_source constant text := 'FROM public.student_lesson_completions slc';
  new_source constant text := 'FROM (SELECT user_id, lesson_id, completed_at FROM public.student_lesson_completions UNION ALL SELECT user_id, lesson_id, completed_at FROM public.teacher_lesson_completions) slc';
BEGIN
  FOREACH sig IN ARRAY ARRAY[
    'public.check_course_completion(uuid)',
    'public.school_overview_stats(uuid)',
    'public.class_engagement_stats(uuid)'
  ] LOOP
    definition := pg_get_functiondef(sig::regprocedure);
    IF (length(definition) - length(replace(definition, new_source, ''))) / length(new_source) <> 1 THEN
      RAISE EXCEPTION 'Unexpected definition for %, stopping', sig;
    END IF;
    EXECUTE replace(definition, new_source, old_source);
  END LOOP;
END;
$rollback$;
```

### B. XP pro nová učitelská dokončení — pouze pokud má být stejné jako klasické

Existující funkce uděluje 15 XP přes `add_xp(NEW.user_id, 15, 'lesson', NEW.lesson_id::text)`. Návrh připojí stejnou serverovou logiku k druhé tabulce, bez zpětného zpracování. Žádná změna RLS ani klientské udělování XP.

```sql
CREATE TRIGGER add_xp_on_teacher_lesson_completion
AFTER INSERT ON public.teacher_lesson_completions
FOR EACH ROW EXECUTE FUNCTION public.trg_add_xp_lesson_completion();
```

Rollback nemění již udělené XP:

```sql
DROP TRIGGER add_xp_on_teacher_lesson_completion
ON public.teacher_lesson_completions;
```

### C. Rodičovský přehled — jen existující propojené děti

Pokud mají rodiče vidět také dokončení učitelských lekcí, rozšířit existující SELECT vlastníka o stejný rodičovský vztah jako v klasické tabulce. Žádná práva k zápisu ani přístup k cizím dětem. Granty SELECT již existují a nemění se.

```sql
ALTER POLICY "Users can read own completions"
ON public.teacher_lesson_completions
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.parent_student_links link
    WHERE link.parent_id = auth.uid()
      AND link.student_id = teacher_lesson_completions.user_id
  )
);
```

Rollback:

```sql
ALTER POLICY "Users can read own completions"
ON public.teacher_lesson_completions
USING (auth.uid() = user_id);
```

## Co zjistit od žáka, pokud chyba trvá

Název lekce a učebnice, zařízení, prohlížeč, snímek přesné červené hlášky; pokud je dostupná technická pomoc, pouze odpověď neúspěšného požadavku dokončení (`code`, `message`, `hint`, bez tokenů). Bez nasazení změny ji žák na zveřejněné aplikaci zatím nemá — nic nebylo publikováno podle pokynu.