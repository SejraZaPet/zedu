# Dvousměrná soukromá konverzace u odevzdání úkolu

Pouze návrh. Nic se neimplementuje, nenasazuje, AGENTS.md, databáze, RLS ani SQL se nemění. SQL níže je text ke schválení.

## Ověřený výchozí stav (čtení DB)
- `assignment_attempts` má `teacher_feedback_text/emoji/at/by` (jeden text na pokus) a `group_id` pro skupinové odevzdání.
- Čtení pokusu: žák (`student_id` nebo `is_assignment_group_member`), učitel úkolu (`a.teacher_id`), kolegové (`is_teaching_unit_collaborator`), rodič přes `parent_student_links`, admin. RESTRICTIVE `demo_iso` přes `demo_can_see_assignment` + `demo_can_see_user`.
- `assignment_comments` = veřejná zeď úkolu (nevhodné pro soukromí).
- `message_reports` má `message_id` navázané na obecné `messages` – pro jinou tabulku nepoužitelné bez úpravy.
- `notifications` má `recipient_id, type, title, body, payload, link, sender_id`.

## A) Doporučení
Nová tabulka `assignment_feedback_messages` navázaná na pokus (`attempt_id`). Důvody: oprávnění se dědí z pokusu (stejní lidé jako dnes vidí hodnocení), vlákno patří k pokusu, smazání pokusu/úkolu smaže vlákno, žádný zásah do obecných zpráv. `messages` by vyžadovalo zakládat konverzace a účastníky na každé odevzdání, řešit kolegy, skupiny i rodiče zvlášť a míchalo by úkoly do schránky zpráv.

Stávající `teacher_feedback_*` zůstává beze změny a v UI se zobrazí jako první (připnutá) zpráva učitele vlákna. Data se nekopírují, stará hodnocení zůstanou vidět. Hodnocení (body, emoji) se dál ukládá do pokusu; vlákno nese jen text.

## B) SQL ke schválení (nespouštět)
```sql
CREATE TABLE public.assignment_feedback_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.assignment_attempts(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  author_role text NOT NULL CHECK (author_role IN ('student','teacher')),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  hidden_at timestamptz,
  hidden_by uuid
);
CREATE INDEX afm_attempt_created_idx ON public.assignment_feedback_messages (attempt_id, created_at);
CREATE INDEX afm_assignment_unread_idx ON public.assignment_feedback_messages (assignment_id, author_role) WHERE read_at IS NULL;
CREATE INDEX afm_author_idx ON public.assignment_feedback_messages (author_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.assignment_feedback_messages TO authenticated;
GRANT ALL ON public.assignment_feedback_messages TO service_role;
ALTER TABLE public.assignment_feedback_messages ENABLE ROW LEVEL SECURITY;

-- Pomocné funkce (SECURITY DEFINER, search_path=public)
CREATE FUNCTION public.afm_is_student_of(_attempt uuid, _uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM assignment_attempts t WHERE t.id=_attempt
    AND (t.student_id=_uid OR is_assignment_group_member(t.group_id,_uid))) $$;
CREATE FUNCTION public.afm_is_grader_of(_attempt uuid, _uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM assignment_attempts t JOIN assignments a ON a.id=t.assignment_id
    WHERE t.id=_attempt AND (a.teacher_id=_uid
      OR is_teaching_unit_collaborator(a.subject_id,a.class_id,a.group_id,_uid)
      OR is_admin())) $$;
CREATE FUNCTION public.afm_is_parent_of(_attempt uuid, _uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM assignment_attempts t JOIN parent_student_links p
    ON p.student_id=t.student_id WHERE t.id=_attempt AND p.parent_id=_uid) $$;
REVOKE EXECUTE ON FUNCTION public.afm_is_student_of(uuid,uuid), public.afm_is_grader_of(uuid,uuid),
  public.afm_is_parent_of(uuid,uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.afm_is_student_of(uuid,uuid), public.afm_is_grader_of(uuid,uuid),
  public.afm_is_parent_of(uuid,uuid) TO authenticated, service_role;

CREATE POLICY afm_select ON public.assignment_feedback_messages FOR SELECT TO authenticated
USING ( (afm_is_student_of(attempt_id,(select auth.uid())) AND hidden_at IS NULL)
     OR afm_is_grader_of(attempt_id,(select auth.uid()))
     OR (afm_is_parent_of(attempt_id,(select auth.uid())) AND hidden_at IS NULL) );
CREATE POLICY afm_insert ON public.assignment_feedback_messages FOR INSERT TO authenticated
WITH CHECK ( author_id=(select auth.uid()) AND read_at IS NULL AND hidden_at IS NULL
  AND NOT is_parent_only((select auth.uid()))
  AND ( (author_role='student' AND afm_is_student_of(attempt_id,(select auth.uid())))
     OR (author_role='teacher' AND afm_is_grader_of(attempt_id,(select auth.uid()))) ) );
-- UPDATE jen pro read_at (příjemce) a hidden_* (učitel); sloupce hlídá trigger
CREATE POLICY afm_update ON public.assignment_feedback_messages FOR UPDATE TO authenticated
USING ( afm_is_student_of(attempt_id,(select auth.uid())) OR afm_is_grader_of(attempt_id,(select auth.uid())) )
WITH CHECK ( afm_is_student_of(attempt_id,(select auth.uid())) OR afm_is_grader_of(attempt_id,(select auth.uid())) );
-- Žádná DELETE politika: zprávy nejdou mazat, jen skrýt.

-- Demo izolace stejně jako u pokusů
CREATE POLICY demo_iso ON public.assignment_feedback_messages AS RESTRICTIVE FOR ALL TO authenticated
USING ((SELECT NOT is_demo_user((select auth.uid()))) OR demo_can_see_assignment(assignment_id))
WITH CHECK ((SELECT NOT is_demo_user((select auth.uid()))) OR demo_can_see_assignment(assignment_id));

-- Trigger BEFORE INSERT: assignment_id musí odpovídat pokusu; rate limit
--   max 10 zpráv / autor / pokus / 10 min a 60 / autor / den -> RAISE 'AFM_RATE'
-- Trigger BEFORE UPDATE: zakáže změnu body/author/attempt/created_at;
--   read_at smí nastavit jen druhá strana; hidden_* jen grader.
-- Trigger AFTER INSERT (SECURITY DEFINER): upsert notifikace (viz D).
```
Rollback:
```sql
DROP TABLE IF EXISTS public.assignment_feedback_messages CASCADE;
DROP FUNCTION IF EXISTS public.afm_is_student_of(uuid,uuid), public.afm_is_grader_of(uuid,uuid),
  public.afm_is_parent_of(uuid,uuid), public.afm_before_insert(), public.afm_before_update(), public.afm_notify();
```
Preview žáci: jsou běžné účty-vlastníci pokusů, fungují jako dnes; notifikace učiteli z preview žáka trigger přeskočí (shodně s vyřazením z výkazů).

Nahlášení: `message_reports` je vázané na `messages`, proto nenavrhuji jeho rozšíření. Místo toho „Skrýt zprávu“ pro učitele (hidden_at) a žákovské tlačítko „Nahlásit“, které vytvoří notifikaci učiteli/školnímu adminovi. Plné nahlašování = volitelná etapa (nullable `feedback_message_id` v `message_reports`, vyžaduje SQL).

## C) UI
Žák (`StudentAssignmentPlayer` → pod `AssignmentFeedbackCard`): vlákno k danému pokusu (první zpráva = teacher_feedback_text), pole „Odpovědět učiteli“ (počítadlo 2000), stav „Odesílám…“ → „Odpověď odeslána“, chyba „Nepodařilo se odeslat, zkuste znovu“, hláška při rate limitu. U více pokusů přepínač pokusu, vlákno patří vybranému. Odpovídat lze až po první zpětné vazbě učitele (rozhodnutí 2).
Učitel (`AssignmentDetailDialog`, `TeacherReviewQueue` pod „Zpětná vazba pro žáka“): stejné vlákno + odpověď, skrytí zprávy. Odznak „Žák odpověděl“ (nepřečtené zprávy role student) v seznamu odevzdání a ve frontě; nový filtr „Žák odpověděl“ v FilterBar. Otevření vlákna nastaví read_at.
Sdílená komponenta `FeedbackThread` + `src/lib/feedback-thread.ts` (sloučení zdrojů, pořadí, validace). 390 px: zprávy přes celou šířku, pole přilepené dole, tlačítka ≥44 px. Rodič: jen čtení, bez pole.

## D) Upozornění
AFTER INSERT trigger: žák → učitel úkolu (typ `assignment_feedback_reply`, „Žák odpověděl“, `/ucitel/ulohy?detail=<assignment_id>`); učitel → žák (a členové skupiny, typ `assignment_feedback`, „Nová zpětná vazba“, `/student/ulohy/<id>`). Proti spamu: pokud existuje nepřečtená notifikace stejného typu pro stejného příjemce a pokus, jen se aktualizuje (počet v payload, created_at) místo nové. E-mail: jen podle stávajících pravidel notify-email; doporučuji pro odpovědi e-mail vypnutý (rozhodnutí 4). Úprava hodnocení v pokusu notifikace nevytváří (zachovat dnešní chování).

## E) Moderace a soukromí
Vidí jen žák/členové skupiny, učitel úkolu, kolegové s hodnoticím právem, admin, rodič (čtení, rozhodnutí 3). Spolužáci ne. Nevhodná zpráva: učitel skryje (žák/rodič ji nevidí, učitel ano, auditní stopa). Smazání úkolu nebo pokusu kaskádou smaže vlákno; smazání žáka smaže jeho pokusy a tím vlákna; zprávy smazaného učitele zůstanou s anonymním autorem. Retence: navrhnout zařazení do `run_log_retention()` (např. 2 roky po konci školního roku) – rozhodnutí 5, vyžaduje SQL.

## F) Etapy
1. Schválení a spuštění SQL (jen po souhlasu Tyny).
2. Lib + `FeedbackThread` + žákovská část; testy.
3. Učitelská část, odznak a filtr „Žák odpověděl“.
4. Upozornění (trigger) a slučování.
5. Volitelně: nahlašování, retence, e-mail.

Rizika: RLS chyba odhalí vlákno spolužákům (kryje RLS test); dvojí zdroj první zprávy; spam notifikací (slučování); výkon odznaků ve frontě (částečný index); demo izolace.

Testy: RLS (SQL skript se `set role`/JWT): žák A nevidí vlákno B, člen skupiny vidí, kolega ano, cizí učitel ne, rodič čte a nepíše, demo pár izoluje, skrytá zpráva neviditelná žákovi, rate limit, zákaz úpravy body. UI (vitest): sloučení teacher_feedback + zprávy, odeslání/chyba/dvojklik, odznak a filtr, vlákno podle pokusu. E2E (Playwright s maketami): učitel napíše → žák odpoví → učitel vidí odznak.
Bez nasazení lze ověřit: unit/UI testy a mock prohlížeč. RLS a triggery až po schválení SQL.

## Rozhodnutí pro Tynu
1. Souhlas s novou tabulkou místo obecných zpráv.
2. Smí žák psát první, nebo až po zpětné vazbě učitele?
3. Mají rodiče vlákno číst?
4. E-mail u odpovědí: ano/ne?
5. Retence vláken (doba).
6. Limity: 2000 znaků, 10 zpráv/10 min, 60/den?
7. Stačí „Skrýt“ + nahlášení učiteli, nebo plné nahlašování?
8. Vidí vlákno i kolegové s hodnoticím právem?

Vyžaduje SQL ke schválení: tabulka, funkce, politiky, triggery (B, D), volitelně retence a rozšíření message_reports. Vše ostatní je frontend.
